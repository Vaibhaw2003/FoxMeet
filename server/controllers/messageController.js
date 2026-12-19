const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');
const { findAuthorizedConversation } = require('./conversationController');
const { createNotification } = require('../services/notificationService');

const POPULATE_MESSAGE = [
  { path: 'sender', select: 'name username avatar' },
  {
    path: 'replyTo',
    select: 'content sender messageType attachments isDeleted',
    populate: { path: 'sender', select: 'name username avatar' },
  },
];

const getMessages = asyncHandler(async (req, res) => {
  const { conversationId } = req.params;
  const me = req.user._id;
  await findAuthorizedConversation(conversationId, me);

  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
  const skip = (page - 1) * limit;

  const filter = {
    conversationId,
    deletedFor: { $ne: me },
  };

  const [total, rawMessages] = await Promise.all([
    Message.countDocuments(filter),
    Message.find(filter)
      .populate(POPULATE_MESSAGE)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
  ]);

  const messages = rawMessages.reverse();

  return ApiResponse.send(
    res,
    200,
    {
      messages,
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + rawMessages.length < total,
      },
    },
    'Messages fetched.'
  );
});

const sendMessage = asyncHandler(async (req, res) => {
  const { conversationId } = req.params;
  const me = req.user._id;
  const conversation = await findAuthorizedConversation(conversationId, me);

  const { content, attachments = [], replyTo, messageType } = req.body;

  let resolvedType = messageType || 'text';
  if (!messageType && attachments.length > 0) {
    resolvedType = attachments[0].type === 'image' ? 'image' : 'document';
  }

  const created = await Message.create({
    conversationId,
    sender: me,
    content: content || '',
    messageType: resolvedType,
    attachments,
    replyTo: replyTo || null,
    readBy: [me],
  });

  conversation.lastMessage = created._id;
  await conversation.save();

  const message = await Message.findById(created._id).populate(POPULATE_MESSAGE);

  const io = req.app.get('io');
  if (io) {
    io.to(`conversation:${conversationId}`).emit('message:new', { message });
  }

  // Notify offline or other participants
  const otherParticipants = conversation.participants.filter(
    (p) => String(p._id) !== String(me)
  );
  await Promise.all(
    otherParticipants.map((recipient) =>
      createNotification({
        userId: recipient._id,
        type: 'message_new',
        title: `New message from ${req.user.name}`,
        message: content || 'Sent an attachment',
        data: { conversationId, messageId: message._id },
      })
    )
  );

  return ApiResponse.send(res, 201, { message }, 'Message sent.');
});

const editMessage = asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.messageId);
  if (!message) {
    throw new ApiError(404, 'Message not found.');
  }

  if (String(message.sender) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only edit your own messages.');
  }

  if (message.isDeleted) {
    throw new ApiError(400, 'Deleted messages cannot be edited.');
  }

  message.content = req.body.content;
  message.editedAt = new Date();
  await message.save();

  const populated = await Message.findById(message._id).populate(POPULATE_MESSAGE);

  const io = req.app.get('io');
  if (io) {
    io.to(`conversation:${message.conversationId}`).emit('message:updated', {
      message: populated,
    });
  }

  return ApiResponse.send(res, 200, { message: populated }, 'Message updated.');
});

const deleteMessage = asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.messageId);
  if (!message) {
    throw new ApiError(404, 'Message not found.');
  }

  await findAuthorizedConversation(message.conversationId, req.user._id);

  const forEveryone = req.query.forEveryone !== 'false';
  const isSender = String(message.sender) === String(req.user._id);

  if (forEveryone) {
    if (!isSender) {
      throw new ApiError(403, 'Only the sender can delete a message for everyone.');
    }
    message.isDeleted = true;
    message.content = 'This message was deleted';
    message.attachments = [];
    await message.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`conversation:${message.conversationId}`).emit('message:deleted', {
        conversationId: message.conversationId,
        messageId: message._id,
        forEveryone: true,
      });
    }
  } else {
    await Message.findByIdAndUpdate(message._id, {
      $addToSet: { deletedFor: req.user._id },
    });
  }

  return ApiResponse.send(res, 200, {}, 'Message deleted.');
});

const reactToMessage = asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.messageId);
  if (!message) {
    throw new ApiError(404, 'Message not found.');
  }

  await findAuthorizedConversation(message.conversationId, req.user._id);

  const { emoji } = req.body;
  const userIdStr = String(req.user._id);
  const existingIdx = message.reactions.findIndex(
    (r) => String(r.user) === userIdStr && r.emoji === emoji
  );

  if (existingIdx >= 0) {
    message.reactions.splice(existingIdx, 1);
  } else {
    message.reactions.push({ user: req.user._id, emoji });
  }

  await message.save();

  const io = req.app.get('io');
  if (io) {
    io.to(`conversation:${message.conversationId}`).emit('message:reacted', {
      conversationId: message.conversationId,
      messageId: message._id,
      reactions: message.reactions,
    });
  }

  return ApiResponse.send(res, 200, { reactions: message.reactions }, 'Reaction updated.');
});

const searchMessages = asyncHandler(async (req, res) => {
  const { conversationId } = req.params;
  await findAuthorizedConversation(conversationId, req.user._id);

  const q = String(req.query.q || '').trim();
  if (!q) {
    return ApiResponse.send(res, 200, { messages: [] }, 'Empty search query.');
  }

  const messages = await Message.find({
    conversationId,
    isDeleted: false,
    deletedFor: { $ne: req.user._id },
    content: new RegExp(escapeRegex(q), 'i'),
  })
    .populate(POPULATE_MESSAGE)
    .sort({ createdAt: -1 })
    .limit(50);

  return ApiResponse.send(res, 200, { messages: messages.reverse() }, 'Search completed.');
});

module.exports = {
  getMessages,
  sendMessage,
  editMessage,
  deleteMessage,
  reactToMessage,
  searchMessages,
};
