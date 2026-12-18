import api, { unwrapResponse } from './api';

export const meetingService = {
  async getMeetings(params = {}) {
    const response = await api.get('/meetings', { params });
    return unwrapResponse(response);
  },

  async getScheduledMeetings() {
    const response = await api.get('/meetings/scheduled');
    return unwrapResponse(response);
  },

  async createMeeting(payload) {
    const response = await api.post('/meetings', payload);
    return unwrapResponse(response);
  },

  async getMeetingByCode(meetingCode) {
    const response = await api.get(`/meetings/${encodeURIComponent(meetingCode)}`);
    return unwrapResponse(response);
  },

  async joinMeeting(meetingCode, payload = {}) {
    const response = await api.post(`/meetings/${encodeURIComponent(meetingCode)}/join`, payload);
    return unwrapResponse(response);
  },

  async leaveMeeting(meetingCode) {
    const response = await api.post(`/meetings/${encodeURIComponent(meetingCode)}/leave`);
    return unwrapResponse(response);
  },

  async endMeeting(meetingCode) {
    const response = await api.post(`/meetings/${encodeURIComponent(meetingCode)}/end`);
    return unwrapResponse(response);
  },

  async updateMeeting(meetingId, payload) {
    const response = await api.put(`/meetings/${meetingId}`, payload);
    return unwrapResponse(response);
  },

  async deleteMeeting(meetingId) {
    const response = await api.delete(`/meetings/${meetingId}`);
    return unwrapResponse(response);
  },
};
