import api from './api';

export const leaveService = {
  async balances(params = {}) {
    const { data } = await api.get('/leaves/balances', { params });
    return data;
  },
  async list(params = {}) {
    const { data } = await api.get('/leaves', { params });
    return data;
  },
  async apply(payload) {
    const { data } = await api.post('/leaves', payload);
    return data;
  },
  async review(id, payload) {
    const { data } = await api.put(`/leaves/${id}/approve`, payload);
    return data;
  },
  async cancel(id) {
    const { data } = await api.put(`/leaves/${id}/cancel`);
    return data;
  },
};
