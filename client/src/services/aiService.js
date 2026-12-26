import api from './api';

export const aiService = {
  async getHistory() {
    const { data } = await api.get('/ai/conversations');
    return data;
  },
  async clearHistory() {
    const { data } = await api.delete('/ai/conversations');
    return data;
  },
  async chat(message) {
    const { data } = await api.post('/ai/chat', { message });
    return data;
  },
  async analyzeResume(payload) {
    const { data } = await api.post('/ai/resume-analyze', payload);
    return data;
  },
  async summarizeReport(payload = {}) {
    const { data } = await api.post('/ai/report-summary', payload);
    return data;
  },
  async draftFeedback(payload) {
    const { data } = await api.post('/ai/feedback-draft', payload);
    return data;
  },
};
