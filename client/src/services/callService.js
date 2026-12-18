import api, { unwrapResponse } from './api';

export const callService = {
  async getCallHistory(params = {}) {
    const response = await api.get('/calls', { params });
    return unwrapResponse(response);
  },

  async createCallLog(payload) {
    const response = await api.post('/calls', payload);
    return unwrapResponse(response);
  },

  async updateCallLog(callId, payload) {
    const response = await api.put(`/calls/${callId}`, payload);
    return unwrapResponse(response);
  },

  async deleteCallLog(callId) {
    const response = await api.delete(`/calls/${callId}`);
    return unwrapResponse(response);
  },
};
