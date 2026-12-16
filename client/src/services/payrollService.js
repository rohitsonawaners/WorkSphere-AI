import api from './api';

export const payrollService = {
  async listStructures() {
    const { data } = await api.get('/payroll/structures');
    return data;
  },
  async upsertStructure(employeeId, payload) {
    const { data } = await api.put(`/payroll/structures/${employeeId}`, payload);
    return data;
  },
  async generate(payload) {
    const { data } = await api.post('/payroll/generate', payload);
    return data;
  },
  async list(params = {}) {
    const { data } = await api.get('/payroll', { params });
    return data;
  },
  async updateStatus(id, status) {
    const { data } = await api.put(`/payroll/${id}/status`, { status });
    return data;
  },
  async downloadPayslip(id, filename) {
    const response = await api.get(`/payroll/${id}/payslip`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename || `payslip-${id}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
