import api from './api';

export const reportService = {
  async getOverview() {
    const { data } = await api.get('/reports/overview');
    return data;
  },
  async getAnalytics() {
    const { data } = await api.get('/reports/analytics');
    return data;
  },
  async exportCsv(type) {
    const response = await api.get('/reports/export', {
      params: { type },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `worksphere-${type}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
