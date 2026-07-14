import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../services/api.client';
import { useAuthStore } from '../../store/auth.store';
import { useToast } from '../../providers/ToastProvider';
import { formatCurrency, getTradeIcon, formatDate } from '@kaamsetu/shared-utils';

export default function JobDetailPage() {
  const { id } = useParams(); const nav = useNavigate(); const { user } = useAuthStore(); const { toast } = useToast(); const qc = useQueryClient();

  const { data, isLoading } = useQuery({ queryKey:['job',id], queryFn: async () => { const r = await apiClient.get(`/jobs/${id}`); return r.data.data; } });

  const applyMut = useMutation({
    mutationFn: async () => { await apiClient.post(`/jobs/${id}/apply`); },
    onSuccess: () => { toast('Applied successfully! 🎉', 'success'); qc.invalidateQueries(['job',id]); },
    onError: e => toast(e.response?.data?.error?.message || 'Application failed', 'error'),
  });

  if (isLoading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center"><div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" /></div>;
  if (!data) return <div className="min-h-screen bg-gray-50 flex items-center justify-center text-gray-400">Job not found</div>;

  const fillPct = Math.round((data.workers_filled / data.workers_needed) * 100);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white px-4 pt-12 pb-6">
        <button onClick={() => nav(-1)} className="text-white/80 text-xl mb-4">←</button>
        <div className="flex items-center gap-3 mb-3">
          <span className="text-4xl">{getTradeIcon(data.trade_category)}</span>
          <div>
            <h1 className="text-xl font-bold">{data.title}</h1>
            <p className="text-orange-100 text-sm">{data.company_name || data.employer_user_name}</p>
          </div>
        </div>
        <div className="flex gap-3">
          {data.is_urgent && <span className="bg-red-500 px-3 py-1 rounded-full text-sm font-bold">🔴 URGENT</span>}
          {data.is_women_safe && <span className="bg-purple-500 px-3 py-1 rounded-full text-sm">👩 Women Safe</span>}
          {data.employer_verified && <span className="bg-white/20 px-3 py-1 rounded-full text-sm">✓ Verified</span>}
        </div>
      </div>

      <div className="px-4 py-5 pb-32">
        {/* Key info */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          {[['💰',formatCurrency(data.daily_wage)+'/day','Daily Wage'],['📅',data.duration_days+' days','Duration'],['⏰',data.work_start_time+' – '+data.work_end_time,'Hours'],['📍',data.location_city,'Location']].map(([i,v,l]) => (
            <div key={l} className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100">
              <p className="text-xl mb-1">{i}</p><p className="font-bold text-gray-900 text-sm">{v}</p><p className="text-xs text-gray-500">{l}</p>
            </div>
          ))}
        </div>

        {/* Fill progress */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-gray-700">Workers Hired</span>
            <span className="font-bold">{data.workers_filled}/{data.workers_needed}</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2">
            <div className="bg-green-500 h-2 rounded-full" style={{ width: `${fillPct}%` }} />
          </div>
          <p className="text-xs text-gray-500 mt-1">{data.workers_needed - data.workers_filled} spots remaining</p>
        </div>

        {/* Description */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-4">
          <h2 className="font-bold text-gray-900 mb-2">Job Description</h2>
          <p className="text-gray-600 text-sm leading-relaxed">{data.description}</p>
        </div>

        {/* Skills */}
        {data.skills?.length > 0 && (
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-4">
            <h2 className="font-bold text-gray-900 mb-2">Required Skills</h2>
            <div className="flex flex-wrap gap-2">
              {data.skills.map(s => <span key={s} className="bg-orange-50 text-orange-700 px-3 py-1 rounded-full text-sm font-medium">{s}</span>)}
            </div>
          </div>
        )}

        {/* Start date */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-4">
          <h2 className="font-bold text-gray-900 mb-2">Schedule</h2>
          <p className="text-gray-600 text-sm">Starts: <span className="font-semibold">{formatDate(data.start_date)}</span></p>
          <p className="text-gray-600 text-sm">Ends: <span className="font-semibold">{formatDate(data.end_date)}</span></p>
          <p className="text-gray-600 text-sm">Address: <span className="font-semibold">{data.location_address}</span></p>
        </div>

        {/* Employer reviews */}
        {data.employer_reviews?.length > 0 && (
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <h2 className="font-bold text-gray-900 mb-3">Employer Reviews ({data.employer_rating?.toFixed(1)} ⭐)</h2>
            {data.employer_reviews.slice(0,3).map(rv => (
              <div key={rv.id} className="border-b border-gray-100 last:border-0 py-2">
                <div className="flex items-center gap-1 mb-1">{'⭐'.repeat(rv.rating)}</div>
                <p className="text-sm text-gray-600">{rv.comment}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CTA */}
      {user?.role === 'worker' && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4">
          <div className="flex gap-3">
            <Link to="/chat" className="bg-gray-100 text-gray-700 font-bold py-3 px-4 rounded-xl text-sm">💬 Chat</Link>
            <button onClick={() => applyMut.mutate()} disabled={applyMut.isPending || data.workers_filled >= data.workers_needed} className="flex-1 bg-orange-500 text-white font-bold py-3 rounded-xl disabled:opacity-50">
              {applyMut.isSuccess ? '✅ Applied!' : data.workers_filled >= data.workers_needed ? 'No Vacancies' : applyMut.isPending ? 'Applying...' : 'Apply Now'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
