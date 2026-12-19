const crypto = require('crypto');
const Meeting = require('../models/Meeting');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { recordActivity } = require('../services/activityService');

function generateMeetingCode() {
  const seg = () => crypto.randomBytes(2).toString('hex');
  return `fox-${seg()}-${seg()}`;
}

async function generateUniqueMeetingId() {
  for (let i = 0; i < 5; i += 1) {
    const candidate = generateMeetingCode();
    const exists = await Meeting.exists({ meetingId: candidate });
    if (!exists) return candidate;
  }
  return `fox-${Date.now().toString(36)}`;
}

const getMeetings = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 25)));
  const skip = (page - 1) * limit;

  const filter = {
    $or: [{ host: me }, { 'participants.user': me }],
  };

  const [total, meetings] = await Promise.all([
    Meeting.countDocuments(filter),
    Meeting.find(filter)
      .populate('host', 'name username avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
  ]);

  return ApiResponse.send(
    res,
    200,
    { meetings, pagination: { page, limit, total, hasMore: skip + meetings.length < total } },
    'Meetings fetched.'
  );
});

const getScheduledMeetings = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const meetings = await Meeting.find({
    type: 'scheduled',
    status: { $ne: 'ended' },
    $or: [{ host: me }, { 'participants.user': me }],
  })
    .populate('host', 'name username avatar')
    .sort({ scheduledAt: 1 });

  return ApiResponse.send(res, 200, { meetings }, 'Scheduled meetings fetched.');
});

const createMeeting = asyncHandler(async (req, res) => {
  const { title, description, type = 'instant', scheduledAt, password } = req.body;
  const meetingId = await generateUniqueMeetingId();
  const isScheduled = type === 'scheduled';

  const meeting = new Meeting({
    meetingId,
    host: req.user._id,
    title,
    description: description || '',
    type,
    scheduledAt: isScheduled && scheduledAt ? new Date(scheduledAt) : null,
    isActive: true,
    status: isScheduled ? 'scheduled' : 'active',
    startTime: isScheduled && scheduledAt ? new Date(scheduledAt) : new Date(),
    participants: [{ user: req.user._id, role: 'host', joinedAt: new Date() }],
  });

  if (password) {
    await meeting.setPassword(password);
  }

  await meeting.save();
  await meeting.populate('host', 'name username avatar');
  await recordActivity(req.user._id, 'meeting:create', `Created meeting "${title}"`, {
    meetingId,
  });

  return ApiResponse.send(res, 201, { meeting }, 'Meeting room created.');
});

const getMeetingByCode = asyncHandler(async (req, res) => {
  const code = req.params.meetingCode;
  const meeting = await Meeting.findOne({ meetingId: code })
    .select('+passwordHash')
    .populate('host', 'name username avatar')
    .populate('participants.user', 'name username avatar');

  if (!meeting) {
    throw new ApiError(404, 'Meeting room not found.');
  }

  const requiresPassword = Boolean(meeting.passwordHash);
  const json = meeting.toJSON();
  json.requiresPassword = requiresPassword;

  return ApiResponse.send(res, 200, { meeting: json }, 'Meeting details fetched.');
});

const joinMeeting = asyncHandler(async (req, res) => {
  const code = req.params.meetingCode;
  const me = req.user._id;

  const meeting = await Meeting.findOne({ meetingId: code }).select('+passwordHash');
  if (!meeting) {
    throw new ApiError(404, 'Meeting room not found.');
  }

  if (!meeting.isActive || meeting.status === 'ended') {
    throw new ApiError(400, 'This meeting has already ended.');
  }

  if (meeting.removedUsers.some((id) => String(id) === String(me))) {
    throw new ApiError(403, 'You have been removed from this meeting by the host.');
  }

  const isHost = String(meeting.host) === String(me);
  if (!isHost && meeting.passwordHash) {
    const valid = await meeting.verifyPassword(req.body?.password);
    if (!valid) {
      throw new ApiError(401, 'Invalid meeting password.');
    }
  }

  const existing = meeting.participants.find((p) => String(p.user) === String(me));
  if (existing) {
    existing.leftAt = null;
    existing.joinedAt = new Date();
  } else {
    meeting.participants.push({
      user: me,
      role: isHost ? 'host' : 'participant',
      joinedAt: new Date(),
    });
  }

  if (meeting.status === 'scheduled') {
    meeting.status = 'active';
    meeting.startTime = new Date();
  }

  await meeting.save();
  await meeting.populate('host', 'name username avatar');

  return ApiResponse.send(res, 200, { meeting }, 'Joined meeting successfully.');
});

const leaveMeeting = asyncHandler(async (req, res) => {
  const code = req.params.meetingCode;
  const me = req.user._id;

  const meeting = await Meeting.findOne({ meetingId: code });
  if (!meeting) {
    throw new ApiError(404, 'Meeting not found.');
  }

  const participant = meeting.participants.find((p) => String(p.user) === String(me));
  if (participant) {
    participant.leftAt = new Date();
    await meeting.save();
  }

  return ApiResponse.send(res, 200, {}, 'Left meeting.');
});

const endMeeting = asyncHandler(async (req, res) => {
  const code = req.params.meetingCode;
  const meeting = await Meeting.findOne({ meetingId: code });

  if (!meeting) {
    throw new ApiError(404, 'Meeting not found.');
  }

  if (String(meeting.host) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Only the meeting host can end the meeting.');
  }

  meeting.isActive = false;
  meeting.status = 'ended';
  meeting.endTime = new Date();
  await meeting.save();

  const io = req.app.get('io');
  if (io) {
    io.to(`meeting:${code}`).emit('meeting:ended', { meetingCode: code });
  }

  return ApiResponse.send(res, 200, { meeting }, 'Meeting ended.');
});

const removeParticipant = asyncHandler(async (req, res) => {
  const { meetingCode, userId } = req.params;
  const meeting = await Meeting.findOne({ meetingId: meetingCode });

  if (!meeting) {
    throw new ApiError(404, 'Meeting not found.');
  }

  if (String(meeting.host) !== String(req.user._id)) {
    throw new ApiError(403, 'Only the meeting host can remove participants.');
  }

  if (String(userId) === String(meeting.host)) {
    throw new ApiError(400, 'Host cannot remove themselves.');
  }

  if (!meeting.removedUsers.some((id) => String(id) === String(userId))) {
    meeting.removedUsers.push(userId);
  }

  const participant = meeting.participants.find((p) => String(p.user) === String(userId));
  if (participant) participant.leftAt = new Date();
  await meeting.save();

  const io = req.app.get('io');
  if (io) {
    io.to(`meeting:${meetingCode}`).emit('meeting:host-remove-user', {
      meetingCode,
      targetUserId: userId,
    });
  }

  return ApiResponse.send(res, 200, {}, 'Participant removed from meeting.');
});

const updateMeeting = asyncHandler(async (req, res) => {
  const meeting = await Meeting.findById(req.params.meetingId);
  if (!meeting) {
    throw new ApiError(404, 'Meeting not found.');
  }

  if (String(meeting.host) !== String(req.user._id)) {
    throw new ApiError(403, 'Only the host can modify this meeting.');
  }

  if (req.body.title) meeting.title = req.body.title;
  if (typeof req.body.description === 'string') meeting.description = req.body.description;
  if (req.body.scheduledAt) meeting.scheduledAt = new Date(req.body.scheduledAt);

  await meeting.save();
  return ApiResponse.send(res, 200, { meeting }, 'Meeting updated.');
});

const deleteMeeting = asyncHandler(async (req, res) => {
  const meeting = await Meeting.findById(req.params.meetingId);
  if (!meeting) {
    throw new ApiError(404, 'Meeting not found.');
  }

  if (String(meeting.host) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Only the host can delete this meeting.');
  }

  await meeting.deleteOne();
  return ApiResponse.send(res, 200, {}, 'Meeting deleted.');
});

module.exports = {
  getMeetings,
  getScheduledMeetings,
  createMeeting,
  getMeetingByCode,
  joinMeeting,
  leaveMeeting,
  endMeeting,
  removeParticipant,
  updateMeeting,
  deleteMeeting,
};
