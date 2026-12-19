const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const USER_SELECT = 'name username email avatar statusText isOnline lastSeen';

async function findAuthorizedConversation(conversationId, userId) {
  const conversation = await Conversation.findById(conversationId)
    .populate('participants', USER_SELECT)
    .populate('admins', USER_SELECT)
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name username avatar' },
    });

  if (!conversation) {
    throw new ApiError(404, 'Conversation not found.');
  }

  const isMember = conversation.participants.some(
    (p) => String(p._id) === String(userId)
  );
  if (!isMember) {
    throw new ApiError(403, 'You are not a participant of this conversation.');
  }

  return conversation;
}

const getConversations = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 30)));
  const skip = (page - 1) * limit;

  const conversations = await Conversation.find({ participants: me })
    .populate('participants', USER_SELECT)
    .populate('admins', USER_SELECT)
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name username avatar' },
    })
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(limit);

  // Compute unread counts per conversation
  const enriched = await Promise.all(
    conversations.map(async (conv) => {
      const unreadCount = await Message.countDocuments({
        conversationId: conv._id,
        sender: { $ne: me },
        readBy: { $ne: me },
        isDeleted: false,
      });
      return {
        ...conv.toJSON(),
        unreadCount,
      };
    })
  );

  return ApiResponse.send(
    res,
    200,
    { conversations: enriched, page, limit },
    'Conversations fetched.'
  );
});

const getConversationById = asyncHandler(async (req, res) => {
  const conversation = await findAuthorizedConversation(
    req.params.conversationId,
    req.user._id
  );
  return ApiResponse.send(res, 200, { conversation }, 'Conversation retrieved.');
});

const createDirectConversation = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const { participantId } = req.body;

  if (String(participantId) === String(me)) {
    throw new ApiError(400, 'Cannot start a direct conversation with yourself.');
  }

  const peer = await User.findById(participantId).select('blockedUsers isSuspended');
  if (!peer || peer.isSuspended) {
    throw new ApiError(404, 'Target user not found.');
  }

  const meFull = await User.findById(me).select('blockedUsers');
  const isBlocked =
    peer.blockedUsers.some((id) => String(id) === String(me)) ||
    meFull.blockedUsers.some((id) => String(id) === String(participantId));

  if (isBlocked) {
    throw new ApiError(403, 'Cannot message this user due to block settings.');
  }

  let conversation = await Conversation.findOne({
    type: 'private',
    participants: { $all: [me, participantId], $size: 2 },
  })
    .populate('participants', USER_SELECT)
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name username avatar' },
    });

  if (!conversation) {
    conversation = await Conversation.create({
      type: 'private',
      participants: [me, participantId],
    });
    conversation = await Conversation.findById(conversation._id).populate(
      'participants',
      USER_SELECT
    );
  }

  return ApiResponse.send(res, 200, { conversation }, 'Direct conversation ready.');
});

const createGroupConversation = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const resolvedName = (req.body.groupName || req.body.name || '').trim();
  const uniqueIds = Array.from(
    new Set([String(me), ...req.body.participantIds.map(String)])
  );

  if (uniqueIds.length < 2) {
    throw new ApiError(400, 'A group conversation requires at least 2 participants.');
  }

  const validUsers = await User.countDocuments({
    _id: { $in: uniqueIds },
    isSuspended: false,
  });
  if (validUsers !== uniqueIds.length) {
    throw new ApiError(400, 'One or more selected participants are invalid.');
  }

  const created = await Conversation.create({
    type: 'group',
    groupName: resolvedName,
    participants: uniqueIds,
    admins: [me],
  });

  const conversation = await Conversation.findById(created._id)
    .populate('participants', USER_SELECT)
    .populate('admins', USER_SELECT);

  return ApiResponse.send(res, 201, { conversation }, 'Group conversation created.');
});

const updateGroupConversation = asyncHandler(async (req, res) => {
  const conversation = await findAuthorizedConversation(
    req.params.conversationId,
    req.user._id
  );

  if (conversation.type !== 'group') {
    throw new ApiError(400, 'Only group conversations can be updated.');
  }

  const isAdmin = conversation.admins.some(
    (a) => String(a._id) === String(req.user._id)
  );
  if (!isAdmin) {
    throw new ApiError(403, 'Only group admins can update group details.');
  }

  const newName = (req.body.groupName || req.body.name || '').trim();
  if (newName) conversation.groupName = newName;
  if (typeof req.body.groupAvatar === 'string') {
    conversation.groupAvatar = req.body.groupAvatar;
  }

  await conversation.save();
  return ApiResponse.send(res, 200, { conversation }, 'Group updated.');
});

const addParticipants = asyncHandler(async (req, res) => {
  const conversation = await findAuthorizedConversation(
    req.params.conversationId,
    req.user._id
  );

  if (conversation.type !== 'group') {
    throw new ApiError(400, 'Cannot add members to a private conversation.');
  }

  const isAdmin = conversation.admins.some(
    (a) => String(a._id) === String(req.user._id)
  );
  if (!isAdmin) {
    throw new ApiError(403, 'Only group admins can add participants.');
  }

  await Conversation.findByIdAndUpdate(conversation._id, {
    $addToSet: { participants: { $each: req.body.participantIds } },
  });

  const updated = await findAuthorizedConversation(conversation._id, req.user._id);
  return ApiResponse.send(res, 200, { conversation: updated }, 'Participants added.');
});

const removeParticipant = asyncHandler(async (req, res) => {
  const conversation = await findAuthorizedConversation(
    req.params.conversationId,
    req.user._id
  );

  if (conversation.type !== 'group') {
    throw new ApiError(400, 'Cannot remove members from a private conversation.');
  }

  const targetUserId = req.params.userId;
  const isSelf = String(targetUserId) === String(req.user._id);
  const isAdmin = conversation.admins.some(
    (a) => String(a._id) === String(req.user._id)
  );

  if (!isSelf && !isAdmin) {
    throw new ApiError(403, 'Only group admins can remove other participants.');
  }

  await Conversation.findByIdAndUpdate(conversation._id, {
    $pull: { participants: targetUserId, admins: targetUserId },
  });

  const updated = await Conversation.findById(conversation._id)
    .populate('participants', USER_SELECT)
    .populate('admins', USER_SELECT);

  return ApiResponse.send(res, 200, { conversation: updated }, 'Participant removed.');
});

const markConversationAsRead = asyncHandler(async (req, res) => {
  const me = req.user._id;
  await findAuthorizedConversation(req.params.conversationId, me);

  await Message.updateMany(
    {
      conversationId: req.params.conversationId,
      sender: { $ne: me },
      readBy: { $ne: me },
    },
    {
      $addToSet: { readBy: me, deliveredTo: me },
    }
  );

  return ApiResponse.send(res, 200, {}, 'Conversation marked as read.');
});

module.exports = {
  getConversations,
  getConversationById,
  createDirectConversation,
  createGroupConversation,
  updateGroupConversation,
  addParticipants,
  removeParticipant,
  markConversationAsRead,
  findAuthorizedConversation,
};
