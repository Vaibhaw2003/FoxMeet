const Activity = require('../models/Activity');
const logger = require('../utils/logger');

async function recordActivity(userId, action, description, metadata = {}) {
  if (!userId) return null;
  try {
    return await Activity.create({
      user: userId,
      action,
      description,
      metadata,
    });
  } catch (err) {
    logger.warn('Failed to record user activity:', err.message);
    return null;
  }
}

module.exports = {
  recordActivity,
};
