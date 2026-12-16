import api from './api';

export const notificationService = {
  async list(params = {}) {
    const { data } = await api.get('/notifications', { params });
    return data;
  },
  async markRead(id) {
    const { data } = await api.put(`/notifications/${id}/read`);
    return data;
  },
  async markAllRead() {
    const { data } = await api.put('/notifications/read-all');
    return data;
  },
};
