const Notification = require('../models/Notification');

let ioInstance = null;

function setNotificationSocketIO(io) {
  ioInstance = io;
}

async function createNotification({ userId, type = 'system', title, message = '', data = {} }) {
  if (!userId || !title) return null;

  const notification = await Notification.create({
    user: userId,
    type,
    title,
    message,
    data,
  });

  if (ioInstance) {
    ioInstance.to(`user:${String(userId)}`).emit('notification:new', notification);
  }

  return notification;
}

module.exports = {
  setNotificationSocketIO,
  createNotification,
};
