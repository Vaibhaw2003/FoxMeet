const express = require('express');
const contactController = require('../controllers/contactController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { addContactSchema, respondContactSchema } = require('../validators/userValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', contactController.getContacts);
router.post('/', validate(addContactSchema), contactController.addContact);
router.get('/requests', contactController.getPendingRequests);
router.put('/requests/:requestId', validate(respondContactSchema), contactController.respondToRequest);
router.delete('/:contactId', contactController.removeContact);

module.exports = router;
