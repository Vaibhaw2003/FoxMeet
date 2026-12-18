import api, { unwrapResponse } from './api';

export const notificationService = {
  async getNotifications(params = {}) {
    const response = await api.get('/notifications', { params });
    return unwrapResponse(response);
  },

  async markAsRead(notificationId) {
    const response = await api.put(`/notifications/${notificationId}/read`);
    return unwrapResponse(response);
  },

  async markAllAsRead() {
    const response = await api.put('/notifications/read-all');
    return unwrapResponse(response);
  },

  async deleteNotification(notificationId) {
    const response = await api.delete(`/notifications/${notificationId}`);
    return unwrapResponse(response);
  },
};
