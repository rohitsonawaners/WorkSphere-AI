import api from './api';

export const reportService = {
  async getOverview() {
    const { data } = await api.get('/reports/overview');
    return data;
  },
};
