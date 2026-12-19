const Call = require('../models/Call');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getIceServers } = require('../config/webrtc');

const USER_SELECT = 'name username avatar';

const getIceConfig = asyncHandler(async (_req, res) => {
  return ApiResponse.send(
    res,
    200,
    { iceServers: getIceServers() },
    'WebRTC ICE server configuration fetched.'
  );
});

async function fetchPaginatedCalls(baseFilter, req) {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
  const skip = (page - 1) * limit;

  const [total, calls] = await Promise.all([
    Call.countDocuments(baseFilter),
    Call.find(baseFilter)
      .populate('caller', USER_SELECT)
      .populate('receiver', USER_SELECT)
      .populate('participants', USER_SELECT)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
  ]);

  return {
    calls,
    pagination: { page, limit, total, hasMore: skip + calls.length < total },
  };
}

const getCallHistory = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const data = await fetchPaginatedCalls(
    { $or: [{ caller: me }, { receiver: me }, { participants: me }] },
    req
  );
  return ApiResponse.send(res, 200, data, 'Call history fetched.');
});

const getMissedCalls = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const data = await fetchPaginatedCalls(
    { receiver: me, status: { $in: ['missed', 'rejected'] } },
    req
  );
  return ApiResponse.send(res, 200, data, 'Missed calls fetched.');
});

const getIncomingCalls = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const data = await fetchPaginatedCalls({ receiver: me }, req);
  return ApiResponse.send(res, 200, data, 'Incoming calls fetched.');
});

const getOutgoingCalls = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const data = await fetchPaginatedCalls({ caller: me }, req);
  return ApiResponse.send(res, 200, data, 'Outgoing calls fetched.');
});

const createCallLog = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const { receiverId, callType, type, conversationId } = req.body;

  if (String(receiverId) === String(me)) {
    throw new ApiError(400, 'Cannot initiate a call with yourself.');
  }

  const receiver = await User.findById(receiverId).select('isSuspended blockedUsers');
  if (!receiver || receiver.isSuspended) {
    throw new ApiError(404, 'Recipient user not found.');
  }

  const isBlocked = receiver.blockedUsers.some((id) => String(id) === String(me));
  if (isBlocked) {
    throw new ApiError(403, 'You cannot call this user.');
  }

  const call = await Call.create({
    caller: me,
    receiver: receiverId,
    participants: [me, receiverId],
    callType: callType || type || 'video',
    status: 'initiated',
    conversationId: conversationId || null,
    startedAt: new Date(),
  });

  return ApiResponse.send(res, 201, { call, _id: call._id }, 'Call log created.');
});

const updateCallLog = asyncHandler(async (req, res) => {
  const call = await Call.findById(req.params.callId);
  if (!call) {
    throw new ApiError(404, 'Call record not found.');
  }

  const me = String(req.user._id);
  const isParticipant =
    String(call.caller) === me ||
    String(call.receiver) === me ||
    call.participants.some((p) => String(p) === me);

  if (!isParticipant) {
    throw new ApiError(403, 'Not authorized to update this call record.');
  }

  if (req.body.status) call.status = req.body.status;
  if (typeof req.body.duration === 'number') call.duration = req.body.duration;
  if (req.body.status === 'completed' || req.body.status === 'missed' || req.body.status === 'rejected') {
    call.endedAt = req.body.endedAt ? new Date(req.body.endedAt) : new Date();
  }

  await call.save();
  return ApiResponse.send(res, 200, { call }, 'Call log updated.');
});

const deleteCallLog = asyncHandler(async (req, res) => {
  const call = await Call.findById(req.params.callId);
  if (!call) {
    throw new ApiError(404, 'Call record not found.');
  }

  const me = String(req.user._id);
  const isParticipant =
    String(call.caller) === me ||
    String(call.receiver) === me ||
    call.participants.some((p) => String(p) === me);

  if (!isParticipant) {
    throw new ApiError(403, 'Not authorized to delete this call record.');
  }

  await call.deleteOne();
  return ApiResponse.send(res, 200, {}, 'Call record deleted.');
});

module.exports = {
  getIceConfig,
  getCallHistory,
  getMissedCalls,
  getIncomingCalls,
  getOutgoingCalls,
  createCallLog,
  updateCallLog,
  deleteCallLog,
};
