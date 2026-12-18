import api, { unwrapResponse } from './api';

export const messageService = {
  async getMessages(conversationId, params = {}) {
    const response = await api.get(`/messages/${conversationId}`, { params });
    return unwrapResponse(response);
  },

  async sendMessage(conversationId, payload) {
    const response = await api.post(`/messages/${conversationId}`, payload);
    return unwrapResponse(response);
  },

  async editMessage(messageId, content) {
    const response = await api.put(`/messages/${messageId}`, { content });
    return unwrapResponse(response);
  },

  async deleteMessage(messageId, deleteForEveryone = true) {
    const response = await api.delete(`/messages/${messageId}`, {
      params: { forEveryone: deleteForEveryone },
    });
    return unwrapResponse(response);
  },

  async reactToMessage(messageId, emoji) {
    const response = await api.post(`/messages/${messageId}/reactions`, { emoji });
    return unwrapResponse(response);
  },

  async searchMessages(conversationId, query) {
    const response = await api.get(`/messages/${conversationId}/search`, {
      params: { q: query },
    });
    return unwrapResponse(response);
  },
};
