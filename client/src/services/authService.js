import api, { unwrapResponse } from './api';

export const authService = {
  async register(formData) {
    const response = await api.post('/auth/register', formData, {
      headers: {
        'Content-Type': formData instanceof FormData ? 'multipart/form-data' : 'application/json',
      },
    });
    return unwrapResponse(response);
  },

  async login(credentials) {
    const response = await api.post('/auth/login', credentials);
    return unwrapResponse(response);
  },

  async logout(refreshToken) {
    const response = await api.post('/auth/logout', { refreshToken });
    return unwrapResponse(response);
  },

  async getMe() {
    const response = await api.get('/auth/me');
    return unwrapResponse(response);
  },

  async forgotPassword(email) {
    const response = await api.post('/auth/forgot-password', { email });
    return unwrapResponse(response);
  },

  async resetPassword({ token, password, confirmPassword }) {
    const response = await api.post(`/auth/reset-password/${encodeURIComponent(token)}`, {
      password,
      confirmPassword,
    });
    return unwrapResponse(response);
  },

  async verifyEmail(token) {
    const response = await api.post('/auth/verify-email', { token });
    return unwrapResponse(response);
  },

  async resendVerification(email) {
    const response = await api.post('/auth/resend-verification', { email });
    return unwrapResponse(response);
  },

  async changePassword(payload) {
    const response = await api.put('/auth/change-password', payload);
    return unwrapResponse(response);
  },
};
