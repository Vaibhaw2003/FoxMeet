const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const {
  hashToken,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateOtpCode,
  generateRandomToken,
  parseDurationMs,
  getRefreshCookieOptions,
} = require('../utils/tokens');
const {
  sendVerificationOtpEmail,
  sendPasswordResetEmail,
} = require('../services/emailService');
const { uploadToStorage } = require('../services/uploadService');
const { recordActivity } = require('../services/activityService');

async function issueAuthSession(user, req, res) {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  await RefreshToken.create({
    user: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(
      Date.now() + parseDurationMs(process.env.JWT_REFRESH_EXPIRES_IN || '7d')
    ),
    createdByIp: req.ip,
    userAgent: req.get('user-agent') || '',
  });

  res.cookie('foxmeet_refresh_token', refreshToken, getRefreshCookieOptions());

  return { accessToken, refreshToken };
}

const register = asyncHandler(async (req, res) => {
  const { name, fullName, username, email, password } = req.body;
  const resolvedName = (name || fullName || '').trim();
  const normalizedEmail = email.toLowerCase().trim();
  const normalizedUsername = username.toLowerCase().trim();

  const existing = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
  });

  if (existing) {
    if (existing.email === normalizedEmail) {
      throw new ApiError(409, 'Email address is already registered.');
    }
    throw new ApiError(409, 'Username is already taken.');
  }

  let avatarData = null;
  if (req.file) {
    avatarData = await uploadToStorage(req.file, 'foxmeet/avatars', req);
  }

  const otpCode = generateOtpCode();
  const user = await User.create({
    name: resolvedName,
    username: normalizedUsername,
    email: normalizedEmail,
    password,
    avatar: avatarData?.url || '',
    avatarPublicId: avatarData?.publicId || '',
    otpCodeHash: hashToken(otpCode),
    otpExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
    isVerified: false,
  });

  await sendVerificationOtpEmail(user, otpCode);
  await recordActivity(user._id, 'auth:register', 'Registered a FoxMeet account');

  const { accessToken, refreshToken } = await issueAuthSession(user, req, res);

  return ApiResponse.send(
    res,
    201,
    {
      user: user.toJSON(),
      accessToken,
      refreshToken,
    },
    'Registration successful. Please verify your email with the OTP sent to your inbox.'
  );
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (user.isSuspended) {
    throw new ApiError(403, 'This account has been suspended.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  user.isOnline = true;
  user.lastSeen = new Date();
  await user.save();

  const { accessToken, refreshToken } = await issueAuthSession(user, req, res);
  await recordActivity(user._id, 'auth:login', 'Signed in to FoxMeet');

  return ApiResponse.send(
    res,
    200,
    {
      user: user.toJSON(),
      accessToken,
      refreshToken,
    },
    'Login successful.'
  );
});

const refreshTokenHandler = asyncHandler(async (req, res) => {
  const incomingToken =
    req.cookies?.foxmeet_refresh_token || req.body?.refreshToken;

  if (!incomingToken) {
    throw new ApiError(401, 'Refresh token is required.');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token.');
  }

  const tokenHash = hashToken(incomingToken);
  const storedToken = await RefreshToken.findOne({ tokenHash });

  if (!storedToken) {
    throw new ApiError(401, 'Refresh token not recognized.');
  }

  // Reuse detection: if a revoked token is presented again, revoke entire token family
  if (storedToken.revokedAt) {
    await RefreshToken.updateMany(
      { user: storedToken.user, revokedAt: null },
      { revokedAt: new Date() }
    );
    res.clearCookie('foxmeet_refresh_token', { path: '/' });
    throw new ApiError(401, 'Refresh token reuse detected. Please sign in again.');
  }

  if (storedToken.expiresAt < new Date()) {
    throw new ApiError(401, 'Refresh token has expired.');
  }

  const user = await User.findById(decoded.sub);
  if (!user || user.isSuspended) {
    throw new ApiError(401, 'User session is no longer valid.');
  }

  // Rotate token
  const newAccessToken = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user);
  const newTokenHash = hashToken(newRefreshToken);

  storedToken.revokedAt = new Date();
  storedToken.replacedByTokenHash = newTokenHash;
  await storedToken.save();

  await RefreshToken.create({
    user: user._id,
    tokenHash: newTokenHash,
    expiresAt: new Date(
      Date.now() + parseDurationMs(process.env.JWT_REFRESH_EXPIRES_IN || '7d')
    ),
    createdByIp: req.ip,
    userAgent: req.get('user-agent') || '',
  });

  res.cookie('foxmeet_refresh_token', newRefreshToken, getRefreshCookieOptions());

  return ApiResponse.send(
    res,
    200,
    {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    },
    'Token refreshed successfully.'
  );
});

const logout = asyncHandler(async (req, res) => {
  const incomingToken =
    req.cookies?.foxmeet_refresh_token || req.body?.refreshToken;

  if (incomingToken) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(incomingToken) },
      { revokedAt: new Date() }
    );
  }

  if (req.user) {
    await User.findByIdAndUpdate(req.user._id, {
      isOnline: false,
      lastSeen: new Date(),
    });
  }

  res.clearCookie('foxmeet_refresh_token', { path: '/' });
  return ApiResponse.send(res, 200, {}, 'Logged out successfully.');
});

const getMe = asyncHandler(async (req, res) => {
  return ApiResponse.send(res, 200, { user: req.user.toJSON() }, 'Current profile fetched.');
});

const verifyEmail = asyncHandler(async (req, res) => {
  const { email, otp, token } = req.body;
  const code = (otp || token || '').trim();
  const codeHash = hashToken(code);

  const query = {
    otpCodeHash: codeHash,
    otpExpiresAt: { $gt: new Date() },
    ...(email ? { email: email.toLowerCase().trim() } : {}),
  };

  const user = await User.findOne(query).select('+otpCodeHash +otpExpiresAt');
  if (!user) {
    throw new ApiError(400, 'Invalid or expired verification code.');
  }

  user.isVerified = true;
  user.otpCodeHash = undefined;
  user.otpExpiresAt = undefined;
  await user.save();

  await recordActivity(user._id, 'auth:verify_email', 'Verified email address');

  return ApiResponse.send(res, 200, { user: user.toJSON() }, 'Email verified successfully.');
});

const resendVerification = asyncHandler(async (req, res) => {
  const normalizedEmail = req.body.email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    return ApiResponse.send(
      res,
      200,
      {},
      'If an account exists for that email, a verification OTP has been sent.'
    );
  }

  if (user.isVerified) {
    return ApiResponse.send(res, 200, {}, 'Email address is already verified.');
  }

  const otpCode = generateOtpCode();
  user.otpCodeHash = hashToken(otpCode);
  user.otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  await sendVerificationOtpEmail(user, otpCode);

  return ApiResponse.send(
    res,
    200,
    {},
    'Verification OTP sent to your email address.'
  );
});

const forgotPassword = asyncHandler(async (req, res) => {
  const normalizedEmail = req.body.email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });

  if (user) {
    const rawToken = generateRandomToken(24);
    user.resetPasswordTokenHash = hashToken(rawToken);
    user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    await sendPasswordResetEmail(user, rawToken);
  }

  return ApiResponse.send(
    res,
    200,
    {},
    'If an account exists for that email, password reset instructions have been sent.'
  );
});

const resetPassword = asyncHandler(async (req, res) => {
  const rawToken = (req.params.token || req.body.token || '').trim();
  if (!rawToken) {
    throw new ApiError(400, 'Reset token is required.');
  }

  const user = await User.findOne({
    resetPasswordTokenHash: hashToken(rawToken),
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    throw new ApiError(400, 'Reset token is invalid or has expired.');
  }

  user.password = req.body.password;
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpiresAt = undefined;
  await user.save();

  // Revoke all refresh tokens after password reset
  await RefreshToken.updateMany(
    { user: user._id, revokedAt: null },
    { revokedAt: new Date() }
  );

  await recordActivity(user._id, 'auth:reset_password', 'Reset account password');

  return ApiResponse.send(res, 200, {}, 'Password has been reset successfully.');
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  const isValid = await user.comparePassword(currentPassword);
  if (!isValid) {
    throw new ApiError(400, 'Current password is incorrect.');
  }

  user.password = newPassword;
  await user.save();

  await RefreshToken.updateMany(
    { user: user._id, revokedAt: null },
    { revokedAt: new Date() }
  );

  await recordActivity(user._id, 'auth:change_password', 'Updated account password');

  return ApiResponse.send(res, 200, {}, 'Password changed successfully.');
});

module.exports = {
  register,
  login,
  refreshToken: refreshTokenHandler,
  logout,
  getMe,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  changePassword,
};
