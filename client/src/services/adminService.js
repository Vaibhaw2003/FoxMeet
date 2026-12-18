import api, { unwrapResponse } from './api';

export const adminService = {
  async getOverview() {
    const response = await api.get('/admin/overview');
    return unwrapResponse(response);
  },

  async getAnalytics(params = {}) {
    const response = await api.get('/admin/analytics', { params });
    return unwrapResponse(response);
  },

  async getUsers(params = {}) {
    const response = await api.get('/admin/users', { params });
    return unwrapResponse(response);
  },

  async updateUserStatus(userId, payload) {
    const response = await api.put(`/admin/users/${userId}/status`, payload);
    return unwrapResponse(response);
  },

  async updateUserRole(userId, role) {
    const response = await api.put(`/admin/users/${userId}/role`, { role });
    return unwrapResponse(response);
  },

  async getReports(params = {}) {
    const response = await api.get('/admin/reports', { params });
    return unwrapResponse(response);
  },

  async resolveReport(reportId, payload) {
    const response = await api.put(`/admin/reports/${reportId}`, payload);
    return unwrapResponse(response);
  },
};
