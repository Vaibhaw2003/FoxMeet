const express = require('express');
const messageController = require('../controllers/messageController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  sendMessageSchema,
  editMessageSchema,
  reactMessageSchema,
} = require('../validators/chatValidator');

const router = express.Router();

router.use(authenticate);

router.get('/:conversationId', messageController.getMessages);
router.get('/:conversationId/search', messageController.searchMessages);
router.post('/:conversationId', validate(sendMessageSchema), messageController.sendMessage);
router.put('/:messageId', validate(editMessageSchema), messageController.editMessage);
router.delete('/:messageId', messageController.deleteMessage);
router.post('/:messageId/reactions', validate(reactMessageSchema), messageController.reactToMessage);

module.exports = router;
