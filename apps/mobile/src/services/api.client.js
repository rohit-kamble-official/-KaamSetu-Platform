// ============================================================
// KaamSetu — Mobile API Client (Axios)
// ============================================================

import axios from 'axios';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:80/api/v1';

export const mobileApiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

mobileApiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;
      try {
        const SecureStore = await import('expo-secure-store');
        const stored = await SecureStore.getItemAsync('kaamsetu-auth-mobile');
        if (stored) {
          const { state } = JSON.parse(stored);
          if (state?.refreshToken) {
            const { data } = await axios.post(`${BASE_URL}/auth/refresh`, {
              refreshToken: state.refreshToken,
            });
            const newToken = data.data.accessToken;
            mobileApiClient.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
            error.config.headers['Authorization'] = `Bearer ${newToken}`;
            return mobileApiClient(error.config);
          }
        }
      } catch { /* fall through */ }
    }
    return Promise.reject(error);
  }
);
