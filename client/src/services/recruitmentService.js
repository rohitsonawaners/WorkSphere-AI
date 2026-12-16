import api from './api';

export const recruitmentService = {
  async listJobs(params = {}) {
    const { data } = await api.get('/jobs', { params });
    return data;
  },
  async createJob(payload) {
    const { data } = await api.post('/jobs', payload);
    return data;
  },
  async updateJob(id, payload) {
    const { data } = await api.put(`/jobs/${id}`, payload);
    return data;
  },
  async closeJob(id) {
    const { data } = await api.delete(`/jobs/${id}`);
    return data;
  },
  async listApplications(params = {}) {
    const { data } = await api.get('/recruitment/applications', { params });
    return data;
  },
  async apply(formData) {
    const { data } = await api.post('/recruitment/apply', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async updateStage(id, payload) {
    const { data } = await api.put(`/recruitment/applications/${id}/stage`, payload);
    return data;
  },
  async downloadResume(id, filename) {
    const response = await api.get(`/recruitment/applications/${id}/resume`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename || `resume-${id}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
