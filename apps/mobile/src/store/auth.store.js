// ============================================================
// KaamSetu — Mobile Auth Store (Zustand + Expo SecureStore)
// apps/mobile/src/store/auth.store.js
// ============================================================

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import * as SecureStore from 'expo-secure-store';
import { mobileApiClient } from '../services/api.client';

// ── SecureStore adapter for Zustand persist ───────────────────
const secureStorage = {
  getItem: async (key) => {
    try { return await SecureStore.getItemAsync(key); }
    catch { return null; }
  },
  setItem: async (key, value) => {
    try { await SecureStore.setItemAsync(key, value); }
    catch { /* ignore on simulator */ }
  },
  removeItem: async (key) => {
    try { await SecureStore.deleteItemAsync(key); }
    catch { /* ignore */ }
  },
};

export const useAuthStore = create()(
  persist(
    (set, get) => ({
      user:         null,
      accessToken:  null,
      refreshToken: null,
      isLoading:    false,
      error:        null,
      isHydrated:   false,

      setHydrated: () => set({ isHydrated: true }),

      initAuth: async () => {
        const { accessToken, refreshToken, refreshAccessToken } = get();
        if (!accessToken && refreshToken) {
          await refreshAccessToken();
        } else if (accessToken) {
          mobileApiClient.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
        }
      },

      sendOTP: async (phone, role, language) => {
        set({ isLoading: true, error: null });
        try {
          await mobileApiClient.post('/auth/send-otp', { phone, role, language });
          set({ isLoading: false });
        } catch (err) {
          const msg = err.response?.data?.error?.message || 'Failed to send OTP. Check your connection.';
          set({ isLoading: false, error: msg });
          throw new Error(msg);
        }
      },

      verifyOTP: async (phone, otp) => {
        set({ isLoading: true, error: null });
        try {
          const deviceId = await getDeviceId();
          const fcmToken = await getFCMToken();
          const { data } = await mobileApiClient.post('/auth/verify-otp', { phone, otp, deviceId, fcmToken });
          const { user, accessToken, refreshToken } = data.data;
          mobileApiClient.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
          set({ user, accessToken, refreshToken, isLoading: false });
        } catch (err) {
          const msg = err.response?.data?.error?.message || 'Invalid OTP. Please try again.';
          set({ isLoading: false, error: msg });
          throw new Error(msg);
        }
      },

      refreshAccessToken: async () => {
        const { refreshToken } = get();
        if (!refreshToken) return false;
        try {
          const { data } = await mobileApiClient.post('/auth/refresh', { refreshToken });
          const { accessToken: newAccess, refreshToken: newRefresh } = data.data;
          mobileApiClient.defaults.headers.common['Authorization'] = `Bearer ${newAccess}`;
          set({ accessToken: newAccess, refreshToken: newRefresh });
          return true;
        } catch {
          set({ user: null, accessToken: null, refreshToken: null });
          return false;
        }
      },

      logout: async () => {
        const { refreshToken } = get();
        try {
          if (refreshToken) await mobileApiClient.post('/auth/logout', { refreshToken });
        } catch { /* ignore */ }
        delete mobileApiClient.defaults.headers.common['Authorization'];
        set({ user: null, accessToken: null, refreshToken: null, error: null });
      },

      updateUser: (updates) => set((state) => ({
        user: state.user ? { ...state.user, ...updates } : null,
      })),

      clearError: () => set({ error: null }),
    }),
    {
      name:    'kaamsetu-auth-mobile',
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({
        user:         state.user,
        accessToken:  state.accessToken,
        refreshToken: state.refreshToken,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);

async function getDeviceId() {
  let id = await SecureStore.getItemAsync('ks_device_id');
  if (!id) {
    id = `mobile_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    await SecureStore.setItemAsync('ks_device_id', id);
  }
  return id;
}

async function getFCMToken() {
  try {
    const { getExpoPushTokenAsync } = await import('expo-notifications');
    const token = await getExpoPushTokenAsync({ projectId: 'kaamsetu-prod' });
    return token.data;
  } catch {
    return undefined;
  }
}
