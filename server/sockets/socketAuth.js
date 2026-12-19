const User = require('../models/User');
const { verifyAccessToken } = require('../utils/tokens');

async function socketAuthMiddleware(socket, next) {
  try {
    const authToken = socket.handshake.auth?.token;
    const header = socket.handshake.headers?.authorization || '';
    const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    const token = authToken || bearerToken;

    if (!token) {
      return next(new Error('Unauthorized: JWT token missing.'));
    }

    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub);

    if (!user || user.isSuspended) {
      return next(new Error('Unauthorized: account invalid or suspended.'));
    }

    socket.user = user;
    return next();
  } catch (err) {
    return next(new Error('Unauthorized: invalid or expired token.'));
  }
}

module.exports = socketAuthMiddleware;
