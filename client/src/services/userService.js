import api, { unwrapResponse } from './api';

export const userService = {
  async searchUsers(query, params = {}) {
    const response = await api.get('/users/search', { params: { q: query, ...params } });
    return unwrapResponse(response);
  },

  async getUserById(userId) {
    const response = await api.get(`/users/${userId}`);
    return unwrapResponse(response);
  },

  async updateProfile(payload) {
    const response = await api.put('/users/profile', payload);
    return unwrapResponse(response);
  },

  async updateAvatar(formData) {
    const response = await api.put('/users/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return unwrapResponse(response);
  },

  async updateSettings(settings) {
    const response = await api.put('/users/settings', settings);
    return unwrapResponse(response);
  },

  async getBlockedUsers() {
    const response = await api.get('/users/blocked');
    return unwrapResponse(response);
  },

  async blockUser(userId) {
    const response = await api.post(`/users/${userId}/block`);
    return unwrapResponse(response);
  },

  async unblockUser(userId) {
    const response = await api.delete(`/users/${userId}/block`);
    return unwrapResponse(response);
  },

  async reportUser(userId, payload) {
    const response = await api.post(`/users/${userId}/report`, payload);
    return unwrapResponse(response);
  },

  async getActivity() {
    const response = await api.get('/users/activity');
    return unwrapResponse(response);
  },
};
