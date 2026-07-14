import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use(config => {
  try {
    const stored = localStorage.getItem('kaamsetu-auth');
    if (stored) {
      const { state } = JSON.parse(stored);
      if (state?.accessToken) config.headers.Authorization = `Bearer ${state.accessToken}`;
    }
  } catch {}
  return config;
});

apiClient.interceptors.response.use(
  r => r,
  async error => {
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;
      try {
        const stored = localStorage.getItem('kaamsetu-auth');
        if (stored) {
          const { state } = JSON.parse(stored);
          if (state?.refreshToken) {
            const { data } = await axios.post(
              `${import.meta.env.VITE_API_URL || '/api/v1'}/auth/refresh`,
              { refreshToken: state.refreshToken }
            );
            const token = data.data.accessToken;
            apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
            error.config.headers['Authorization'] = `Bearer ${token}`;
            return apiClient(error.config);
          }
        }
      } catch {}
      localStorage.removeItem('kaamsetu-auth');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
