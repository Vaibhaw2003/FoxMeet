const express = require('express');
const meetingController = require('../controllers/meetingController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createMeetingSchema,
  joinMeetingSchema,
  updateMeetingSchema,
} = require('../validators/meetingValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', meetingController.getMeetings);
router.get('/scheduled', meetingController.getScheduledMeetings);
router.post('/', validate(createMeetingSchema), meetingController.createMeeting);
router.get('/:meetingCode', meetingController.getMeetingByCode);
router.post('/:meetingCode/join', validate(joinMeetingSchema), meetingController.joinMeeting);
router.post('/:meetingCode/leave', meetingController.leaveMeeting);
router.post('/:meetingCode/end', meetingController.endMeeting);
router.delete('/:meetingCode/participants/:userId', meetingController.removeParticipant);
router.put('/:meetingId', validate(updateMeetingSchema), meetingController.updateMeeting);
router.delete('/:meetingId', meetingController.deleteMeeting);

module.exports = router;
