import api from './api';

export const performanceService = {
  async list(params = {}) {
    const { data } = await api.get('/performances', { params });
    return data;
  },
  async create(payload) {
    const { data } = await api.post('/performances', payload);
    return data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/performances/${id}`, payload);
    return data;
  },
  async remove(id) {
    const { data } = await api.delete(`/performances/${id}`);
    return data;
  },
};
