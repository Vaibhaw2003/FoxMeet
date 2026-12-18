import api, { unwrapResponse } from './api';

export const conversationService = {
  async getConversations(params = {}) {
    const response = await api.get('/conversations', { params });
    return unwrapResponse(response);
  },

  async getConversationById(conversationId) {
    const response = await api.get(`/conversations/${conversationId}`);
    return unwrapResponse(response);
  },

  async createDirectConversation(participantId) {
    const response = await api.post('/conversations/direct', { participantId });
    return unwrapResponse(response);
  },

  async createGroupConversation(payload) {
    const response = await api.post('/conversations/group', payload);
    return unwrapResponse(response);
  },

  async updateGroupConversation(conversationId, payload) {
    const response = await api.put(`/conversations/${conversationId}`, payload);
    return unwrapResponse(response);
  },

  async addParticipants(conversationId, participantIds) {
    const response = await api.post(`/conversations/${conversationId}/participants`, {
      participantIds,
    });
    return unwrapResponse(response);
  },

  async removeParticipant(conversationId, userId) {
    const response = await api.delete(`/conversations/${conversationId}/participants/${userId}`);
    return unwrapResponse(response);
  },

  async markAsRead(conversationId) {
    const response = await api.post(`/conversations/${conversationId}/read`);
    return unwrapResponse(response);
  },
};
