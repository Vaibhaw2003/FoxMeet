import api, { unwrapResponse } from './api';

export const uploadService = {
  async uploadFile(file, type = 'document', onProgress) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);

    const response = await api.post('/uploads', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (event) => {
        if (onProgress && event.total) {
          onProgress(Math.round((event.loaded * 100) / event.total));
        }
      },
    });

    return unwrapResponse(response);
  },
};
