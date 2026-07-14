// ============================================================
// KaamSetu — Custom Hooks (JavaScript)
// ============================================================

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../services/api.client';
import { useAuthStore } from '../store/auth.store';

// ─── User & Profile ──────────────────────────────────────────
export function useMe() {
  const { accessToken } = useAuthStore();
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const { data } = await apiClient.get('/users/me');
      return data.data;
    },
    enabled: !!accessToken,
    staleTime: 1000 * 60 * 5,
  });
}

// ─── Jobs ────────────────────────────────────────────────────
export function useNearbyJobs(params = {}) {
  return useQuery({
    queryKey: ['jobs', 'nearby', params],
    queryFn: async () => {
      const { data } = await apiClient.get('/jobs/nearby', { params });
      return data;
    },
    enabled: !!(params.lat && params.lng),
    staleTime: 1000 * 30,
  });
}

export function useJob(jobId) {
  return useQuery({
    queryKey: ['job', jobId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/jobs/${jobId}`);
      return data.data;
    },
    enabled: !!jobId,
  });
}

export function useApplyJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (jobId) => {
      const { data } = await apiClient.post(`/jobs/${jobId}/apply`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });
}

// ─── Wallet ──────────────────────────────────────────────────
export function useWallet() {
  return useQuery({
    queryKey: ['wallet'],
    queryFn: async () => {
      const { data } = await apiClient.get('/payments/wallet');
      return data.data;
    },
    staleTime: 1000 * 30,
  });
}

export function useWithdraw() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ amount, upiId }) => {
      const { data } = await apiClient.post('/payments/withdraw', { amount, upiId });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
    },
  });
}

// ─── Notifications ───────────────────────────────────────────
export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await apiClient.get('/notifications');
      return data.data;
    },
    refetchInterval: 30000,
  });
}
