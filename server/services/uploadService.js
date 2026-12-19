const fs = require('fs');
const path = require('path');
const { cloudinary, isCloudinaryConfigured } = require('../config/cloudinary');
const { IMAGE_MIME_TYPES } = require('../middleware/upload');

function removeLocalFile(filePath) {
  if (!filePath) return;
  fs.unlink(filePath, () => {});
}

async function uploadToStorage(file, folder = 'foxmeet/general', req = null) {
  if (!file) return null;

  const isImage = IMAGE_MIME_TYPES.has(file.mimetype);
  const resourceType = isImage ? 'image' : 'raw';

  if (isCloudinaryConfigured) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder,
        resource_type: resourceType,
      });
      removeLocalFile(file.path);
      return {
        url: result.secure_url,
        publicId: result.public_id,
        name: file.originalname,
        size: file.size,
        mimeType: file.mimetype,
        type: isImage ? 'image' : 'document',
      };
    } catch (err) {
      removeLocalFile(file.path);
      throw err;
    }
  }

  // Local fallback when Cloudinary credentials are not set in development
  const baseUrl = req
    ? `${req.protocol}://${req.get('host')}`
    : process.env.SERVER_URL || `http://localhost:${process.env.PORT || 5000}`;

  return {
    url: `${baseUrl}/uploads/${path.basename(file.path)}`,
    publicId: '',
    name: file.originalname,
    size: file.size,
    mimeType: file.mimetype,
    type: isImage ? 'image' : 'document',
  };
}

async function deleteFromStorage(publicId, resourceType = 'image') {
  if (!publicId || !isCloudinaryConfigured) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch {
    // Best-effort cleanup
  }
}

module.exports = {
  uploadToStorage,
  deleteFromStorage,
  removeLocalFile,
};
