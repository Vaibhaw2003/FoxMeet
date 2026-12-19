const { Server } = require('socket.io');
const User = require('../models/User');
const logger = require('../utils/logger');
const socketAuthMiddleware = require('./socketAuth');
const presenceStore = require('./presenceStore');
const registerChatHandlers = require('./chatSocket');
const { registerCallHandlers, cleanupAbandonedCallsForUser } = require('./callSocket');
const { registerMeetingHandlers, cleanupSocketMeetings } = require('./meetingSocket');
const { setNotificationSocketIO } = require('../services/notificationService');

function initSocketServer(httpServer, allowedOrigins) {
  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
    },
    pingTimeout: 25000,
    pingInterval: 10000,
  });

  setNotificationSocketIO(io);
  io.use(socketAuthMiddleware);

  io.on('connection', async (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);

    const cameOnline = presenceStore.addUserSocket(userId, socket.id);
    if (cameOnline) {
      await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() }).catch(() => {});
      socket.broadcast.emit('user:online', { userId });
      socket.broadcast.emit('presence:update', { userId, isOnline: true });
    }

    // Send full online list to newly connected socket
    socket.emit('presence:list', presenceStore.getOnlineUserIds());

    registerChatHandlers(io, socket);
    registerCallHandlers(io, socket);
    registerMeetingHandlers(io, socket);

    socket.on('disconnect', async (reason) => {
      logger.debug(`Socket disconnected for user ${userId}: ${reason}`);
      cleanupSocketMeetings(io, socket);

      const wentOffline = presenceStore.removeUserSocket(userId, socket.id);
      if (wentOffline) {
        await cleanupAbandonedCallsForUser(io, userId);
        await User.findByIdAndUpdate(userId, {
          isOnline: false,
          lastSeen: new Date(),
        }).catch(() => {});
        socket.broadcast.emit('user:offline', { userId });
        socket.broadcast.emit('presence:update', { userId, isOnline: false });
      }
    });
  });

  return io;
}

module.exports = initSocketServer;
