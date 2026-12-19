const Contact = require('../models/Contact');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification } = require('../services/notificationService');

const getContacts = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const rows = await Contact.find({
    status: 'accepted',
    $or: [{ requester: me }, { recipient: me }],
  })
    .populate('requester', 'name username email avatar bio statusText isOnline lastSeen')
    .populate('recipient', 'name username email avatar bio statusText isOnline lastSeen')
    .sort({ updatedAt: -1 });

  const contacts = rows.map((row) => {
    const peer =
      String(row.requester._id) === String(me) ? row.recipient : row.requester;
    return {
      _id: peer._id,
      contactRecordId: row._id,
      user: peer,
      ...peer.toJSON(),
    };
  });

  return ApiResponse.send(res, 200, { contacts }, 'Contacts fetched.');
});

const addContact = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const targetId = req.body.userId;

  if (String(targetId) === String(me)) {
    throw new ApiError(400, 'You cannot add yourself as a contact.');
  }

  const targetUser = await User.findById(targetId);
  if (!targetUser || targetUser.isSuspended) {
    throw new ApiError(404, 'User not found.');
  }

  const existing = await Contact.findOne({
    $or: [
      { requester: me, recipient: targetId },
      { requester: targetId, recipient: me },
    ],
  });

  if (existing) {
    if (existing.status === 'accepted') {
      throw new ApiError(409, 'User is already in your contacts.');
    }
    if (existing.status === 'pending') {
      if (String(existing.recipient) === String(me)) {
        existing.status = 'accepted';
        await existing.save();
        return ApiResponse.send(res, 200, { contact: existing }, 'Contact request accepted.');
      }
      throw new ApiError(409, 'Contact request already pending.');
    }
    existing.requester = me;
    existing.recipient = targetId;
    existing.status = 'pending';
    await existing.save();
    return ApiResponse.send(res, 200, { contact: existing }, 'Contact request sent.');
  }

  const contact = await Contact.create({
    requester: me,
    recipient: targetId,
    status: 'pending',
  });

  await createNotification({
    userId: targetId,
    type: 'contact_request',
    title: 'New Contact Request',
    message: `${req.user.name} wants to connect with you on FoxMeet.`,
    data: { requestId: contact._id, requesterId: me },
  });

  return ApiResponse.send(res, 201, { contact }, 'Contact request sent.');
});

const getPendingRequests = asyncHandler(async (req, res) => {
  const requests = await Contact.find({
    recipient: req.user._id,
    status: 'pending',
  })
    .populate('requester', 'name username email avatar bio')
    .sort({ createdAt: -1 });

  const formatted = requests.map((r) => ({
    _id: r._id,
    sender: r.requester,
    status: r.status,
    createdAt: r.createdAt,
  }));

  return ApiResponse.send(res, 200, { requests: formatted }, 'Pending contact requests fetched.');
});

const respondToRequest = asyncHandler(async (req, res) => {
  const { requestId } = req.params;
  const { action } = req.body;

  const contact = await Contact.findOne({
    _id: requestId,
    recipient: req.user._id,
    status: 'pending',
  });

  if (!contact) {
    throw new ApiError(404, 'Pending contact request not found.');
  }

  contact.status = action === 'accept' ? 'accepted' : 'rejected';
  await contact.save();

  return ApiResponse.send(
    res,
    200,
    { contact },
    action === 'accept' ? 'Contact request accepted.' : 'Contact request rejected.'
  );
});

const removeContact = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const targetId = req.params.contactId;

  const deleted = await Contact.findOneAndDelete({
    $or: [
      { _id: targetId, $or: [{ requester: me }, { recipient: me }] },
      { requester: me, recipient: targetId },
      { requester: targetId, recipient: me },
    ],
  });

  if (!deleted) {
    throw new ApiError(404, 'Contact not found.');
  }

  return ApiResponse.send(res, 200, {}, 'Contact removed.');
});

module.exports = {
  getContacts,
  addContact,
  getPendingRequests,
  respondToRequest,
  removeContact,
};
