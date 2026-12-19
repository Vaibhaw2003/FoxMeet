const express = require('express');
const conversationController = require('../controllers/conversationController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createDirectSchema,
  createGroupSchema,
  updateGroupSchema,
  addParticipantsSchema,
} = require('../validators/chatValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', conversationController.getConversations);
router.post('/direct', validate(createDirectSchema), conversationController.createDirectConversation);
router.post('/group', validate(createGroupSchema), conversationController.createGroupConversation);
router.get('/:conversationId', conversationController.getConversationById);
router.put('/:conversationId', validate(updateGroupSchema), conversationController.updateGroupConversation);
router.post(
  '/:conversationId/participants',
  validate(addParticipantsSchema),
  conversationController.addParticipants
);
router.delete('/:conversationId/participants/:userId', conversationController.removeParticipant);
router.post('/:conversationId/read', conversationController.markConversationAsRead);

module.exports = router;
