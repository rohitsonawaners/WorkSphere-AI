import api from './api';

export const employeeService = {
  async list(params = {}) {
    const { data } = await api.get('/employees', { params });
    return data;
  },
  async get(id) {
    const { data } = await api.get(`/employees/${id}`);
    return data;
  },
  async create(payload) {
    const { data } = await api.post('/employees', payload);
    return data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/employees/${id}`, payload);
    return data;
  },
  async deactivate(id, payload = {}) {
    const { data } = await api.delete(`/employees/${id}`, { data: payload });
    return data;
  },
};
