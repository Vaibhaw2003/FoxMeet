const express = require('express');
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');
const {
  updateProfileSchema,
  updateSettingsSchema,
  reportUserSchema,
} = require('../validators/userValidator');

const router = express.Router();

router.use(authenticate);

router.get('/me', userController.getProfile);
router.get('/search', userController.searchUsers);
router.get('/online', userController.getOnlineUsers);
router.get('/blocked', userController.getBlockedUsers);
router.get('/activity', userController.getUserActivity);
router.put('/profile', validate(updateProfileSchema), userController.updateProfile);
router.put('/avatar', uploadImageOnly.single('avatar'), userController.updateAvatar);
router.put('/settings', validate(updateSettingsSchema), userController.updateSettings);

router.get('/:userId', userController.getUserById);
router.post('/:userId/block', userController.blockUser);
router.delete('/:userId/block', userController.unblockUser);
router.post('/:userId/report', validate(reportUserSchema), userController.reportUser);

module.exports = router;
