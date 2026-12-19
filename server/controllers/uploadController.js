const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { uploadToStorage } = require('../services/uploadService');

const uploadFile = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'No file was provided.');
  }

  const uploadType = req.body.type || 'document';
  const folderMap = {
    avatar: 'foxmeet/avatars',
    image: 'foxmeet/chat-images',
    document: 'foxmeet/documents',
  };

  const folder = folderMap[uploadType] || 'foxmeet/general';
  const uploaded = await uploadToStorage(req.file, folder, req);

  return ApiResponse.send(res, 201, uploaded, 'File uploaded successfully.');
});

module.exports = {
  uploadFile,
};
