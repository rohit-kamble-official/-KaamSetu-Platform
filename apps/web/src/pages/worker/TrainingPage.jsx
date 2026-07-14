import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiClient } from '../../services/api.client';
import { useToast } from '../../providers/ToastProvider';
import { getTradeIcon } from '@kaamsetu/shared-utils';

export default function TrainingPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: courses, isLoading } = useQuery({
    queryKey: ['training'],
    queryFn: async () => { const r = await apiClient.get('/users/me/training'); return r.data.data; },
  });

  const enrollMut = useMutation({
    mutationFn: async (courseId) => { await apiClient.post(`/users/me/training/${courseId}/enroll`); },
    onSuccess: () => { toast('Enrolled successfully!', 'success'); qc.invalidateQueries(['training']); },
    onError: () => toast('Enrollment failed', 'error'),
  });

  const progressMut = useMutation({
    mutationFn: async ({ courseId, progress }) => { await apiClient.patch(`/users/me/training/${courseId}/progress`, { progress }); },
    onSuccess: (_, v) => { if (v.progress >= 100) toast('🎓 Course complete! Certificate earned!', 'success'); qc.invalidateQueries(['training']); },
  });

  const enrolled   = courses?.filter(c => c.enrolled_at) || [];
  const available  = courses?.filter(c => !c.enrolled_at) || [];
  const completed  = enrolled.filter(c => c.completed_at);
  const inProgress = enrolled.filter(c => !c.completed_at);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-br from-purple-600 to-purple-700 text-white px-4 pt-12 pb-6">
        <Link to="/worker/home" className="text-white/80 text-xl mb-4 block">←</Link>
        <h1 className="text-2xl font-bold">Training Center</h1>
        <p className="text-purple-100 text-sm mt-1">Learn skills. Earn certificates. Get better jobs.</p>
        <div className="mt-4 flex gap-3">
          {[['📚', completed.length, 'Completed'], ['▶️', inProgress.length, 'In Progress'], ['🏆', completed.length, 'Certificates']].map(([i,n,l]) => (
            <div key={l} className="bg-white/20 rounded-xl px-4 py-2 text-center flex-1">
              <p className="text-xl">{i}</p><p className="text-lg font-bold">{n}</p><p className="text-xs text-purple-100">{l}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="px-4 py-5 pb-24">
        {/* In Progress */}
        {inProgress.length > 0 && (
          <div className="mb-6">
            <h2 className="font-bold text-gray-900 mb-3">▶️ Continue Learning</h2>
            <div className="space-y-3">
              {inProgress.map(c => (
                <div key={c.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                  <div className="flex items-start gap-3 mb-3">
                    <span className="text-3xl">{getTradeIcon(c.trade_category)}</span>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 text-sm">{c.title}</h3>
                      <p className="text-xs text-gray-500">{c.duration_mins} min</p>
                    </div>
                    <span className="text-xs font-bold text-purple-600">{c.progress_pct}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mb-3">
                    <div className="bg-purple-600 h-2 rounded-full transition-all" style={{ width: `${c.progress_pct}%` }} />
                  </div>
                  <div className="flex gap-2">
                    {[25,50,75,100].filter(p => p > c.progress_pct).slice(0,1).map(p => (
                      <button key={p} onClick={() => progressMut.mutate({ courseId: c.id, progress: p })} className="flex-1 bg-purple-600 text-white py-2 rounded-xl text-sm font-semibold">
                        {p === 100 ? '✅ Mark Complete' : `Progress to ${p}%`}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Completed with certificate */}
        {completed.length > 0 && (
          <div className="mb-6">
            <h2 className="font-bold text-gray-900 mb-3">🏆 Certificates Earned</h2>
            <div className="space-y-2">
              {completed.map(c => (
                <div key={c.id} className="bg-green-50 border border-green-200 rounded-2xl p-4 flex items-center gap-3">
                  <span className="text-3xl">{getTradeIcon(c.trade_category)}</span>
                  <div className="flex-1">
                    <h3 className="font-semibold text-green-800 text-sm">{c.title}</h3>
                    <p className="text-xs text-green-600">Completed · Certificate earned ✓</p>
                  </div>
                  <span className="text-2xl">🏆</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Available to enroll */}
        <div>
          <h2 className="font-bold text-gray-900 mb-3">📚 Available Courses</h2>
          {isLoading && Array.from({length:3}).map((_,i) => <div key={i} className="bg-white rounded-2xl h-24 animate-pulse mb-3" />)}
          <div className="space-y-3">
            {available.map(c => (
              <div key={c.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                <div className="flex items-start gap-3">
                  <span className="text-3xl">{getTradeIcon(c.trade_category)}</span>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 text-sm">{c.title}</h3>
                    <p className="text-xs text-gray-500 mt-0.5">{c.description}</p>
                    <p className="text-xs text-gray-400 mt-1">⏱ {c.duration_mins} min · 🆓 Free</p>
                  </div>
                </div>
                <button onClick={() => enrollMut.mutate(c.id)} disabled={enrollMut.isPending} className="mt-3 w-full bg-purple-100 text-purple-700 font-semibold py-2 rounded-xl text-sm hover:bg-purple-200 transition-colors">
                  Enroll →
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
