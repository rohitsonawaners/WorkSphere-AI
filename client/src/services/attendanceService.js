import api from './api';

export const attendanceService = {
  async list(params = {}) {
    const { data } = await api.get('/attendance', { params });
    return data;
  },
  async checkIn(payload = {}) {
    const { data } = await api.post('/attendance/check-in', payload);
    return data;
  },
  async checkOut(payload = {}) {
    const { data } = await api.post('/attendance/check-out', payload);
    return data;
  },
  async reviewException(id, payload) {
    const { data } = await api.put(`/attendance/${id}/exception`, payload);
    return data;
  },
};
