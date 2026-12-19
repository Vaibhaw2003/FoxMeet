const express = require('express');
const uploadController = require('../controllers/uploadController');
const { authenticate } = require('../middleware/auth');
const { uploadLimiter } = require('../middleware/rateLimiter');
const { uploadAny } = require('../middleware/upload');

const router = express.Router();

router.use(authenticate);

router.post('/', uploadLimiter, uploadAny.single('file'), uploadController.uploadFile);

module.exports = router;
