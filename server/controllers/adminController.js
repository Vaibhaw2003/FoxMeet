const User = require('../models/User');
const Call = require('../models/Call');
const Meeting = require('../models/Meeting');
const Message = require('../models/Message');
const Report = require('../models/Report');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');

const getOverview = asyncHandler(async (_req, res) => {
  const [totalUsers, activeUsers, totalCalls, totalMeetings, totalMessages, reportedUsers] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isOnline: true }),
      Call.countDocuments(),
      Meeting.countDocuments(),
      Message.countDocuments(),
      Report.countDocuments({ status: 'pending' }),
    ]);

  return ApiResponse.send(
    res,
    200,
    {
      overview: {
        totalUsers,
        activeUsers,
        totalCalls,
        totalMeetings,
        totalMessages,
        reportedUsers,
      },
    },
    'Admin overview fetched.'
  );
});

const getAnalytics = asyncHandler(async (_req, res) => {
  const days = 7;
  const startDate = new Date();
  startDate.setHours(0, 0, 0, 0);
  startDate.setDate(startDate.getDate() - (days - 1));

  const [callsAgg, meetingsAgg, usersAgg] = await Promise.all([
    Call.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
    Meeting.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
    User.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
  const callMap = toMap(callsAgg);
  const meetingMap = toMap(meetingsAgg);
  const userMap = toMap(usersAgg);

  const series = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    series.push({
      date: key,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      calls: callMap[key] || 0,
      meetings: meetingMap[key] || 0,
      users: userMap[key] || 0,
    });
  }

  return ApiResponse.send(res, 200, { series }, 'Analytics fetched.');
});

const getUsers = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
  const skip = (page - 1) * limit;

  const filter = {};
  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: regex }, { username: regex }, { email: regex }];
  }

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
  ]);

  return ApiResponse.send(
    res,
    200,
    { users, pagination: { page, limit, total } },
    'Admin users fetched.'
  );
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { isSuspended } = req.body;

  if (String(userId) === String(req.user._id)) {
    throw new ApiError(400, 'Admins cannot suspend their own account.');
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { isSuspended: Boolean(isSuspended) },
    { new: true }
  );

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  return ApiResponse.send(res, 200, { user }, 'User status updated.');
});

const updateUserRole = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { role } = req.body;

  if (!['user', 'admin'].includes(role)) {
    throw new ApiError(400, 'Invalid role specified.');
  }

  if (String(userId) === String(req.user._id)) {
    throw new ApiError(400, 'Admins cannot downgrade their own role.');
  }

  const user = await User.findByIdAndUpdate(userId, { role }, { new: true });
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  return ApiResponse.send(res, 200, { user }, 'User role updated.');
});

const getReports = asyncHandler(async (req, res) => {
  const status = req.query.status;
  const filter = status ? { status } : {};

  const reports = await Report.find(filter)
    .populate('reporter', 'name username email avatar')
    .populate('reportedUser', 'name username email avatar isSuspended')
    .sort({ createdAt: -1 })
    .limit(100);

  return ApiResponse.send(res, 200, { reports }, 'Reports fetched.');
});

const resolveReport = asyncHandler(async (req, res) => {
  const { reportId } = req.params;
  const { status = 'resolved', resolutionNote = '' } = req.body;

  if (!['pending', 'reviewed', 'resolved', 'dismissed'].includes(status)) {
    throw new ApiError(400, 'Invalid report status.');
  }

  const report = await Report.findByIdAndUpdate(
    reportId,
    {
      status,
      resolutionNote,
      resolvedBy: req.user._id,
    },
    { new: true }
  );

  if (!report) {
    throw new ApiError(404, 'Report not found.');
  }

  return ApiResponse.send(res, 200, { report }, 'Report updated.');
});

module.exports = {
  getOverview,
  getAnalytics,
  getUsers,
  updateUserStatus,
  updateUserRole,
  getReports,
  resolveReport,
};
