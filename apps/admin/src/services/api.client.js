import axios from 'axios';
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost/api/v1',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});
const getToken = () => { try { return JSON.parse(localStorage.getItem('ks-admin-auth') || '{}').token; } catch { return null; } };
apiClient.interceptors.request.use(c => { const t = getToken(); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
apiClient.interceptors.response.use(r => r, e => { if (e.response?.status === 401) window.location.href = '/login'; return Promise.reject(e); });
