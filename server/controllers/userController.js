const User = require('../models/User');
const Report = require('../models/Report');
const Activity = require('../models/Activity');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');
const { uploadToStorage, deleteFromStorage } = require('../services/uploadService');
const { recordActivity } = require('../services/activityService');

const getProfile = asyncHandler(async (req, res) => {
  return ApiResponse.send(res, 200, { user: req.user.toJSON() }, 'Profile fetched.');
});

const updateProfile = asyncHandler(async (req, res) => {
  const { name, fullName, username, bio, statusText } = req.body;
  const user = await User.findById(req.user._id);

  if (username && username.toLowerCase() !== user.username) {
    const taken = await User.findOne({
      username: username.toLowerCase(),
      _id: { $ne: user._id },
    });
    if (taken) {
      throw new ApiError(409, 'Username is already taken.');
    }
    user.username = username.toLowerCase();
  }

  if (name || fullName) user.name = (name || fullName).trim();
  if (typeof bio === 'string') user.bio = bio;
  if (typeof statusText === 'string') user.statusText = statusText;

  await user.save();
  await recordActivity(user._id, 'profile:update', 'Updated profile details');

  return ApiResponse.send(res, 200, { user: user.toJSON() }, 'Profile updated successfully.');
});

const updateAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Please upload an image file.');
  }

  const user = await User.findById(req.user._id).select('+avatarPublicId');
  const uploaded = await uploadToStorage(req.file, 'foxmeet/avatars', req);

  if (user.avatarPublicId) {
    await deleteFromStorage(user.avatarPublicId, 'image');
  }

  user.avatar = uploaded.url;
  user.avatarPublicId = uploaded.publicId || '';
  await user.save();

  await recordActivity(user._id, 'profile:avatar', 'Updated profile picture');

  return ApiResponse.send(
    res,
    200,
    { avatar: user.avatar, user: user.toJSON() },
    'Profile picture updated.'
  );
});

const updateSettings = asyncHandler(async (req, res) => {
  const { notifications, privacy, theme } = req.body;
  const user = await User.findById(req.user._id);

  if (notifications) {
    user.settings.notifications = {
      ...user.settings.notifications.toObject(),
      ...notifications,
    };
  }
  if (privacy) {
    user.settings.privacy = {
      ...user.settings.privacy.toObject(),
      ...privacy,
    };
  }
  if (theme) {
    user.settings.theme = theme;
  }

  await user.save();
  return ApiResponse.send(res, 200, { user: user.toJSON() }, 'Settings updated.');
});

const searchUsers = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));

  const filter = {
    _id: { $ne: req.user._id },
    isSuspended: false,
  };

  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: regex }, { username: regex }, { email: regex }];
  }

  const users = await User.find(filter)
    .select('name username email avatar bio statusText isOnline lastSeen')
    .limit(limit)
    .sort({ isOnline: -1, name: 1 });

  return ApiResponse.send(res, 200, { users }, 'Users retrieved.');
});

const getOnlineUsers = asyncHandler(async (req, res) => {
  const users = await User.find({
    _id: { $ne: req.user._id },
    isOnline: true,
    isSuspended: false,
    'settings.privacy.showOnlineStatus': { $ne: false },
  }).select('name username avatar statusText isOnline lastSeen');

  return ApiResponse.send(res, 200, { users }, 'Online users fetched.');
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.userId).select(
    'name username avatar bio statusText isOnline lastSeen createdAt'
  );
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }
  return ApiResponse.send(res, 200, { user }, 'User profile retrieved.');
});

const getBlockedUsers = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate(
    'blockedUsers',
    'name username avatar bio'
  );
  return ApiResponse.send(
    res,
    200,
    { blockedUsers: user?.blockedUsers || [] },
    'Blocked users retrieved.'
  );
});

const blockUser = asyncHandler(async (req, res) => {
  const targetId = req.params.userId;
  if (String(targetId) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot block yourself.');
  }

  const target = await User.findById(targetId);
  if (!target) {
    throw new ApiError(404, 'Target user not found.');
  }

  await User.findByIdAndUpdate(req.user._id, {
    $addToSet: { blockedUsers: targetId },
  });

  return ApiResponse.send(res, 200, {}, 'User blocked successfully.');
});

const unblockUser = asyncHandler(async (req, res) => {
  const targetId = req.params.userId;
  await User.findByIdAndUpdate(req.user._id, {
    $pull: { blockedUsers: targetId },
  });

  return ApiResponse.send(res, 200, {}, 'User unblocked successfully.');
});

const reportUser = asyncHandler(async (req, res) => {
  const targetId = req.params.userId;
  if (String(targetId) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot report yourself.');
  }

  const target = await User.findById(targetId);
  if (!target) {
    throw new ApiError(404, 'Reported user not found.');
  }

  const report = await Report.create({
    reporter: req.user._id,
    reportedUser: targetId,
    reason: req.body.reason,
    details: req.body.details || '',
  });

  return ApiResponse.send(res, 201, { report }, 'Report submitted.');
});

const getUserActivity = asyncHandler(async (req, res) => {
  const limit = Math.min(30, Math.max(1, Number(req.query.limit || 10)));
  const activities = await Activity.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(limit);

  return ApiResponse.send(res, 200, { activities }, 'Activity log fetched.');
});

module.exports = {
  getProfile,
  updateProfile,
  updateAvatar,
  updateSettings,
  searchUsers,
  getOnlineUsers,
  getUserById,
  getBlockedUsers,
  blockUser,
  unblockUser,
  reportUser,
  getUserActivity,
};
