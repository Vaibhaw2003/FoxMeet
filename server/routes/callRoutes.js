const express = require('express');
const callController = require('../controllers/callController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createCallSchema, updateCallSchema } = require('../validators/callValidator');

const router = express.Router();

router.use(authenticate);

router.get('/ice-config', callController.getIceConfig);
router.get('/', callController.getCallHistory);
router.get('/missed', callController.getMissedCalls);
router.get('/incoming', callController.getIncomingCalls);
router.get('/outgoing', callController.getOutgoingCalls);
router.post('/', validate(createCallSchema), callController.createCallLog);
router.put('/:callId', validate(updateCallSchema), callController.updateCallLog);
router.delete('/:callId', callController.deleteCallLog);

module.exports = router;
