import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { apiClient } from '../services/api.client';

export const useAuthStore = create()(
  persist(
    (set, get) => ({
      user: null, accessToken: null, refreshToken: null, isLoading: false, error: null,

      sendOTP: async (phone, role, language) => {
        set({ isLoading: true, error: null });
        try { await apiClient.post('/auth/send-otp', { phone, role, language }); set({ isLoading: false }); }
        catch (e) { set({ isLoading: false, error: e.response?.data?.error?.message || 'Failed to send OTP' }); throw e; }
      },

      verifyOTP: async (phone, otp) => {
        set({ isLoading: true, error: null });
        try {
          const deviceId = getDeviceId();
          const { data } = await apiClient.post('/auth/verify-otp', { phone, otp, deviceId, platform: 'web' });
          const { user, accessToken, refreshToken } = data.data;
          apiClient.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
          set({ user, accessToken, refreshToken, isLoading: false });
        } catch (e) { set({ isLoading: false, error: e.response?.data?.error?.message || 'Invalid OTP' }); throw e; }
      },

      logout: async () => {
        try { await apiClient.post('/auth/logout', { refreshToken: get().refreshToken }); } catch {}
        delete apiClient.defaults.headers.common['Authorization'];
        set({ user: null, accessToken: null, refreshToken: null });
      },

      updateUser: updates => set(s => ({ user: s.user ? { ...s.user, ...updates } : null })),
      clearError: () => set({ error: null }),
    }),
    {
      name: 'kaamsetu-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: s => ({ user: s.user, accessToken: s.accessToken, refreshToken: s.refreshToken }),
    }
  )
);

function getDeviceId() {
  let id = localStorage.getItem('ks_device_id');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('ks_device_id', id); }
  return id;
}
