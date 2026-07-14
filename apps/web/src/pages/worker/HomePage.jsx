import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../services/api.client';
import { useAuthStore } from '../../store/auth.store';
import { formatCurrency, getKaamLevel, getKaamColor, getTradeIcon, timeAgo } from '@kaamsetu/shared-utils';

function JobCard({ job }) {
  const nav = useNavigate();
  return (
    <div onClick={() => nav(`/jobs/${job.id}`)} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 cursor-pointer hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{getTradeIcon(job.trade_category)}</span>
          <div>
            <h3 className="font-semibold text-gray-900 text-sm leading-tight">{job.title}</h3>
            <p className="text-xs text-gray-500">{job.employer_name} {job.employer_verified && '✓'}</p>
          </div>
        </div>
        {job.is_urgent && <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-0.5 rounded-full">URGENT</span>}
      </div>
      <div className="flex items-center gap-3 text-xs text-gray-600 mt-3">
        <span className="font-bold text-green-700 text-sm">{formatCurrency(job.daily_wage)}/day</span>
        <span>📍 {job.distance_km?.toFixed(1)} km</span>
        <span>📅 {job.duration_days}d</span>
        <span>👥 {job.workers_needed - job.workers_filled} left</span>
      </div>
      {job.is_women_safe && <span className="mt-2 inline-block text-xs text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full">👩 Women Safe</span>}
    </div>
  );
}

export default function WorkerHome() {
  const { user } = useAuthStore();
  const [loc, setLoc] = useState(null);
  const [locErr, setLocErr] = useState('');
  const [filter, setFilter] = useState({ tradeCategory: '', isUrgent: false, isWomenSafe: false });

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      p => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setLocErr('Location access denied. Using default city: Nagpur.'),
      { timeout: 8000 }
    );
  }, []);

  const { data: meData } = useQuery({
    queryKey: ['me'],
    queryFn: async () => { const r = await apiClient.get('/users/me'); return r.data.data; },
  });

  const { data: jobsData, isLoading } = useQuery({
    queryKey: ['jobs-nearby', loc, filter],
    queryFn: async () => {
      const params = { lat: loc?.lat || 21.1458, lng: loc?.lng || 79.0882, radiusKm: 15, limit: 20, ...filter, tradeCategory: filter.tradeCategory || undefined };
      const r = await apiClient.get('/jobs/nearby', { params });
      return r.data;
    },
    staleTime: 30000,
  });

  const wp = meData?.worker_profile;
  const kaamLevel = getKaamLevel(wp?.kaam_score || 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white px-4 pt-12 pb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-orange-100 text-sm">Namaste 🙏</p>
            <h1 className="text-xl font-bold">{meData?.name || user?.phone}</h1>
          </div>
          <Link to="/sos" className="bg-red-500 rounded-full p-3 shadow-lg">
            <span className="text-xl">🆘</span>
          </Link>
        </div>

        {/* KaamScore + Wallet mini card */}
        <div className="bg-white/20 backdrop-blur rounded-2xl p-4 flex gap-4">
          <div className="flex-1 text-center">
            <p className="text-orange-100 text-xs">KaamScore</p>
            <p className="text-2xl font-bold">{wp?.kaam_score || 500}</p>
            <p className="text-xs" style={{ color: getKaamColor(wp?.kaam_score || 0) }}>{kaamLevel.toUpperCase()}</p>
          </div>
          <div className="w-px bg-white/30" />
          <div className="flex-1 text-center">
            <p className="text-orange-100 text-xs">Wallet</p>
            <p className="text-2xl font-bold">{formatCurrency(wp?.wallet_balance || 0)}</p>
            <Link to="/worker/wallet" className="text-xs text-orange-100 underline">Withdraw</Link>
          </div>
          <div className="w-px bg-white/30" />
          <div className="flex-1 text-center">
            <p className="text-orange-100 text-xs">Jobs Done</p>
            <p className="text-2xl font-bold">{wp?.total_jobs_done || 0}</p>
            <p className="text-xs text-orange-100">⭐ {wp?.average_rating?.toFixed(1) || '0.0'}</p>
          </div>
        </div>
      </div>

      {/* KYC Banner */}
      {meData?.kyc_status !== 'complete' && (
        <div className="mx-4 mt-4 bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center justify-between">
          <div>
            <p className="text-amber-800 font-semibold text-sm">Complete KYC</p>
            <p className="text-amber-600 text-xs">Get verified & unlock more jobs</p>
          </div>
          <Link to="/worker/kyc" className="bg-amber-500 text-white text-sm px-4 py-2 rounded-xl font-semibold">Start →</Link>
        </div>
      )}

      {/* Quick Actions */}
      <div className="px-4 mt-4 grid grid-cols-4 gap-3">
        {[
          { icon:'📚', label:'Training', to:'/worker/training' },
          { icon:'💬', label:'Chat', to:'/chat' },
          { icon:'👥', label:'Refer', to:'/worker/referral' },
          { icon:'👤', label:'Profile', to:'/worker/profile' },
        ].map(a => (
          <Link key={a.label} to={a.to} className="bg-white rounded-2xl p-3 flex flex-col items-center gap-1 shadow-sm border border-gray-100">
            <span className="text-2xl">{a.icon}</span>
            <span className="text-xs text-gray-600">{a.label}</span>
          </Link>
        ))}
      </div>

      {/* Filters */}
      <div className="px-4 mt-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-gray-900">Nearby Jobs</h2>
          <Link to="/worker/jobs" className="text-orange-600 text-sm font-semibold">See all →</Link>
        </div>
        {locErr && <p className="text-xs text-amber-600 mb-2">{locErr}</p>}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {['','electrician','plumber','painter','driver','mason','carpenter','cleaner'].map(t => (
            <button key={t} onClick={() => setFilter(f => ({...f, tradeCategory: t}))}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${filter.tradeCategory===t ? 'bg-orange-500 text-white' : 'bg-white text-gray-700 border border-gray-200'}`}>
              {t ? `${getTradeIcon(t)} ${t}` : 'All'}
            </button>
          ))}
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={() => setFilter(f=>({...f,isUrgent:!f.isUrgent}))} className={`px-3 py-1 rounded-full text-xs font-semibold ${filter.isUrgent?'bg-red-500 text-white':'bg-white text-gray-600 border border-gray-200'}`}>🔴 Urgent</button>
          <button onClick={() => setFilter(f=>({...f,isWomenSafe:!f.isWomenSafe}))} className={`px-3 py-1 rounded-full text-xs font-semibold ${filter.isWomenSafe?'bg-purple-500 text-white':'bg-white text-gray-600 border border-gray-200'}`}>👩 Women Safe</button>
        </div>
      </div>

      {/* Job List */}
      <div className="px-4 mt-3 pb-24 space-y-3">
        {isLoading && Array.from({length:4}).map((_,i) => (
          <div key={i} className="bg-white rounded-2xl h-24 animate-pulse" />
        ))}
        {jobsData?.data?.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <p className="text-4xl mb-3">🔍</p>
            <p className="font-semibold">No jobs nearby right now</p>
            <p className="text-sm">Try expanding the radius or removing filters</p>
          </div>
        )}
        {jobsData?.data?.map(job => <JobCard key={job.id} job={job} />)}
      </div>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex">
        {[
          { icon:'🏠',label:'Home',  to:'/worker/home' },
          { icon:'💼',label:'Jobs',  to:'/worker/jobs' },
          { icon:'💰',label:'Wallet',to:'/worker/wallet' },
          { icon:'👤',label:'Profile',to:'/worker/profile'},
        ].map(n => (
          <Link key={n.label} to={n.to} className="flex-1 py-3 flex flex-col items-center gap-0.5">
            <span className="text-xl">{n.icon}</span>
            <span className="text-xs text-gray-600">{n.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
