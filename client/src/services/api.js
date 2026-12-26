import axios from 'axios';

const apiOrigin = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');
const api = axios.create({ baseURL: apiOrigin ? `${apiOrigin}/api` : '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('token');
    }
    return Promise.reject(error);
  }
);

export default api;
