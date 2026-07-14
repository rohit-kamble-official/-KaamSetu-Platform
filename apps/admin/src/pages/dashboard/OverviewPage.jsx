import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { apiClient } from '../../services/api.client';

const COLORS = ['#E8470A','#1C2B6E','#0E7F5A','#B45309','#B91C1C','#6B21A8'];

function StatCard({ icon, label, value, sub, color = 'bg-white' }) {
  return (
    <div className={`${color} rounded-2xl p-5 shadow-sm border border-gray-100`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-3xl">{icon}</span>
        {sub && <span className={`text-xs font-semibold px-2 py-1 rounded-full ${sub > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{sub > 0 ? '+' : ''}{sub} today</span>}
      </div>
      <p className="text-3xl font-black text-gray-900">{value}</p>
      <p className="text-sm text-gray-500 mt-1">{label}</p>
    </div>
  );
}

export default function OverviewPage() {
  const { data: metrics } = useQuery({ queryKey:['admin-metrics'],  queryFn: async () => { const r = await apiClient.get('/admin/metrics'); return r.data.data; }, refetchInterval: 15000 });
  const { data: jobTrend } = useQuery({ queryKey:['jobs-trend'],    queryFn: async () => { const r = await apiClient.get('/admin/analytics/jobs-trend'); return r.data.data; } });
  const { data: payTrend } = useQuery({ queryKey:['pay-trend'],     queryFn: async () => { const r = await apiClient.get('/admin/analytics/payment-trend'); return r.data.data; } });
  const { data: trades }   = useQuery({ queryKey:['trades-dist'],   queryFn: async () => { const r = await apiClient.get('/admin/analytics/trades'); return r.data.data; } });
  const { data: kpi }      = useQuery({ queryKey:['admin-kpi'],     queryFn: async () => { const r = await apiClient.get('/admin/analytics/kpi'); return r.data.data; } });

  const fmt = v => v >= 1e7 ? `₹${(v/1e7).toFixed(1)}Cr` : v >= 1e5 ? `₹${(v/1e5).toFixed(1)}L` : v >= 100 ? `₹${(v/100).toLocaleString('en-IN')}` : String(v || 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black text-gray-900">Dashboard</h1>
          <p className="text-gray-500 text-sm">{new Date().toLocaleDateString('en-IN', { weekday:'long', year:'numeric', month:'long', day:'numeric' })}</p>
        </div>
        {metrics?.activeSOS > 0 && (
          <div className="bg-red-600 text-white px-4 py-2 rounded-xl font-bold animate-pulse">
            🆘 {metrics.activeSOS} Active SOS
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon="👷" label="Total Workers"   value={(metrics?.totalWorkers||0).toLocaleString()} sub={metrics?.todayWorkers} />
        <StatCard icon="🏢" label="Total Employers" value={(metrics?.totalEmployers||0).toLocaleString()} />
        <StatCard icon="💼" label="Active Jobs"     value={(metrics?.activeJobs||0).toLocaleString()} sub={metrics?.todayJobs} />
        <StatCard icon="💰" label="Escrow Held"     value={fmt(metrics?.escrowHeld)} color="bg-green-50" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard icon="🤝" label="Active Contracts"  value={(metrics?.activeContracts||0).toLocaleString()} />
        <StatCard icon="✅" label="Payment Success"   value={`${metrics?.paymentSuccessPct||0}%`} color="bg-blue-50" />
        <StatCard icon="🚨" label="Fraud Flags"       value={metrics?.fraudFlags||0} color={metrics?.fraudFlags > 0 ? 'bg-red-50' : 'bg-white'} />
        <StatCard icon="🆘" label="Active SOS"        value={metrics?.activeSOS||0} color={metrics?.activeSOS > 0 ? 'bg-red-50' : 'bg-white'} />
      </div>

      {/* KPI row */}
      {kpi && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            ['👷', 'Workers Placed', kpi.unique_workers_placed],
            ['⏱', 'Avg Placement (hrs)', kpi.avg_placement_hours],
            ['⭐', 'Platform Rating', kpi.platform_avg_rating],
            ['🎓', 'Trainings Completed', kpi.trainings_completed],
          ].map(([i,l,v]) => (
            <div key={l} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-center">
              <p className="text-2xl mb-1">{i}</p>
              <p className="text-2xl font-black text-gray-900">{typeof v === 'number' ? v.toLocaleString() : v}</p>
              <p className="text-xs text-gray-500 mt-1">{l}</p>
            </div>
          ))}
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Jobs Trend */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
          <h2 className="font-bold text-gray-900 mb-4">Jobs Posted (7 days)</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={jobTrend||[]}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="day" tick={{ fontSize:12 }} />
              <YAxis tick={{ fontSize:12 }} />
              <Tooltip />
              <Bar dataKey="jobs" fill="#E8470A" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Payment Trend */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
          <h2 className="font-bold text-gray-900 mb-4">Payments Released (7 days)</h2>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={payTrend||[]}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="day" tick={{ fontSize:12 }} />
              <YAxis tick={{ fontSize:12 }} />
              <Tooltip formatter={v => [`₹${v.toLocaleString()}`, 'Amount']} />
              <Line type="monotone" dataKey="amount" stroke="#0E7F5A" strokeWidth={2} dot={{ r:4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Trade Distribution */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
        <h2 className="font-bold text-gray-900 mb-4">Jobs by Trade Category</h2>
        <div className="flex flex-col md:flex-row gap-4 items-center">
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={trades||[]} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${(percent*100).toFixed(0)}%`} labelLine={false}>
                {(trades||[]).map((_,i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
