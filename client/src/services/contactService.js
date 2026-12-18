import api, { unwrapResponse } from './api';

export const contactService = {
  async getContacts(params = {}) {
    const response = await api.get('/contacts', { params });
    return unwrapResponse(response);
  },

  async addContact(userId) {
    const response = await api.post('/contacts', { userId });
    return unwrapResponse(response);
  },

  async removeContact(contactId) {
    const response = await api.delete(`/contacts/${contactId}`);
    return unwrapResponse(response);
  },

  async getPendingRequests() {
    const response = await api.get('/contacts/requests');
    return unwrapResponse(response);
  },

  async respondToRequest(requestId, action) {
    const response = await api.put(`/contacts/requests/${requestId}`, { action });
    return unwrapResponse(response);
  },
};
