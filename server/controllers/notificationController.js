const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 25)));
  const skip = (page - 1) * limit;

  const [total, notifications, unreadCount] = await Promise.all([
    Notification.countDocuments({ user: req.user._id }),
    Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);

  return ApiResponse.send(
    res,
    200,
    { notifications, unreadCount, pagination: { page, limit, total } },
    'Notifications fetched.'
  );
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.notificationId, user: req.user._id },
    { isRead: true },
    { new: true }
  );

  if (!notification) {
    throw new ApiError(404, 'Notification not found.');
  }

  return ApiResponse.send(res, 200, { notification }, 'Notification marked as read.');
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { user: req.user._id, isRead: false },
    { isRead: true }
  );

  return ApiResponse.send(res, 200, {}, 'All notifications marked as read.');
});

const deleteNotification = asyncHandler(async (req, res) => {
  const deleted = await Notification.findOneAndDelete({
    _id: req.params.notificationId,
    user: req.user._id,
  });

  if (!deleted) {
    throw new ApiError(404, 'Notification not found.');
  }

  return ApiResponse.send(res, 200, {}, 'Notification deleted.');
});

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
