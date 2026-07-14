// ============================================================
// KaamSetu — Admin Dashboard (React)
// apps/admin/src/pages/DashboardPage.tsx
// ============================================================

import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { apiClient } from '../services/api.client';

// ── Types ─────────────────────────────────────────────────────


// ── Nav items ─────────────────────────────────────────────────
const NAV = [
  { id: 'dashboard', icon: '📊', label: 'Dashboard' },
  { id: 'users',     icon: '👥', label: 'Users' },
  { id: 'jobs',      icon: '💼', label: 'Jobs' },
  { id: 'payments',  icon: '💳', label: 'Payments' },
  { id: 'sos',       icon: '🆘', label: 'SOS Alerts' },
  { id: 'fraud',     icon: '🛡️', label: 'Fraud Queue' },
  { id: 'notifs',    icon: '🔔', label: 'Notifications' },
];

const COLORS = ['#E8470A', '#1C2B6E', '#0E7F5A', '#B45309', '#B91C1C'];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [liveEvents, setLiveEvents] = useState([]);
  const [socket, setSocket] = useState(null);

  // ── Real-time socket ──────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    const s = io(import.meta.env.VITE_REALTIME_URL || 'ws://localhost:3007', {
      auth: { token },
      transports: ['websocket'],
    });
    s.on('connect', () => {
      setLiveEvents(prev => [`[${new Date().toLocaleTimeString()}] Connected to realtime`, ...prev.slice(0, 49)]);
    });
    s.on('sos:alert', (data) => {
      setLiveEvents(prev => [`[SOS] User ${data.userId} triggered SOS at ${data.lat?.toFixed(3)},${data.lng?.toFixed(3)}`, ...prev.slice(0, 49)]);
    });
    s.on('payment:released', (data) => {
      setLiveEvents(prev => [`[PAY] ₹${(data.perWorkerPayout / 100).toLocaleString('en-IN')} released for job ${data.jobId}`, ...prev.slice(0, 49)]);
    });
    s.on('job:new_match', (data) => {
      setLiveEvents(prev => [`[JOB] New job ${data.jobId} posted`, ...prev.slice(0, 49)]);
    });
    setSocket(s);
    return () => { s.disconnect(); };
  }, []);

  // ── Data queries ──────────────────────────────────────────
  const { data: metrics } = useQuery({
    queryKey: ['admin-metrics'],
    queryFn: async () => (await apiClient.get('/admin/metrics')).data.data as DashboardMetrics,
    refetchInterval: 30000,
    placeholderData: {
      totalWorkers: 24812, totalEmployers: 6430, activeJobs: 1847,
      escrowHeld: 8400000, paymentSuccess: 98.2, activeSOS: 3,
      todayJobs: 127, todayWorkers: 342, fraudFlags: 7,
    },
  });

  const { data: users } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => (await apiClient.get('/admin/users?limit=20')).data.data,
    enabled: activeTab === 'users',
    placeholderData: MOCK_USERS,
  });

  const { data: jobs } = useQuery({
    queryKey: ['admin-jobs'],
    queryFn: async () => (await apiClient.get('/admin/jobs?limit=20')).data.data,
    enabled: activeTab === 'jobs',
    placeholderData: MOCK_JOBS,
  });

  const { data: fraudQueue } = useQuery({
    queryKey: ['admin-fraud'],
    queryFn: async () => (await apiClient.get('/admin/fraud')).data.data,
    enabled: activeTab === 'fraud',
    placeholderData: MOCK_FRAUD,
  });

  const { data: sosAlerts } = useQuery({
    queryKey: ['admin-sos'],
    queryFn: async () => (await apiClient.get('/admin/sos?status=active')).data.data,
    enabled: activeTab === 'sos',
    refetchInterval: activeTab === 'sos' ? 5000 : false,
    placeholderData: MOCK_SOS,
  });

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#0F172A', fontFamily: 'Sora, sans-serif', overflow: 'hidden' }}>

      {/* ── Sidebar ── */}
      <div style={{ width: 200, background: '#0F172A', borderRight: '0.5px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', padding: '20px 0', flexShrink: 0 }}>
        <div style={{ padding: '0 16px 20px', fontSize: 18, fontWeight: 800, color: '#E8470A' }}>
          Kaam<span style={{ color: '#2D3F8F' }}>Setu</span>
          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)', fontWeight: 500, marginTop: 2 }}>Admin Dashboard</div>
        </div>
        {NAV.map(item => (
          <button key={item.id} onClick={() => setActiveTab(item.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 16px', border: 'none', background: activeTab === item.id ? 'rgba(255,255,255,0.07)' : 'transparent', color: activeTab === item.id ? '#fff' : 'rgba(255,255,255,0.45)', cursor: 'pointer', fontSize: 13, fontWeight: 600, fontFamily: 'Sora, sans-serif', textAlign: 'left', transition: 'all 0.15s' }}>
            <span style={{ fontSize: 16 }}>{item.icon}</span>
            {item.label}
            {item.id === 'sos' && metrics?.activeSOS ? <span style={{ marginLeft: 'auto', background: '#B91C1C', color: '#fff', fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 10 }}>{metrics.activeSOS}</span> : null}
            {item.id === 'fraud' && metrics?.fraudFlags ? <span style={{ marginLeft: 'auto', background: '#B45309', color: '#fff', fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 10 }}>{metrics.fraudFlags}</span> : null}
          </button>
        ))}
        <div style={{ marginTop: 'auto', padding: '0 16px' }}>
          <button onClick={() => { localStorage.removeItem('admin_token'); window.location.href = '/login'; }} style={{ width: '100%', padding: 10, background: 'rgba(185,28,28,0.15)', border: '0.5px solid rgba(185,28,28,0.3)', color: '#F87171', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 600, fontFamily: 'Sora, sans-serif' }}>
            Logout
          </button>
        </div>
      </div>

      {/* ── Main area ── */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {/* Top bar */}
        <div style={{ background: '#0F172A', borderBottom: '0.5px solid rgba(255,255,255,0.07)', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#fff' }}>{NAV.find(n => n.id === activeTab)?.icon} {NAV.find(n => n.id === activeTab)?.label}</div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: socket?.connected ? '#0E7F5A' : '#B91C1C', animation: socket?.connected ? 'pulse 2s infinite' : undefined }} />
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>{socket?.connected ? 'Live' : 'Disconnected'}</span>
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>{new Date().toLocaleTimeString()}</span>
          </div>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>

          {/* ── DASHBOARD TAB ── */}
          {activeTab === 'dashboard' && (
            <>
              {/* Metrics grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px,1fr))', gap: 10, marginBottom: 20 }}>
                {[
                  { label: 'Total Workers', value: metrics?.totalWorkers?.toLocaleString('en-IN'), sub: `+${metrics?.todayWorkers} today`, color: '#E8470A' },
                  { label: 'Total Employers', value: metrics?.totalEmployers?.toLocaleString('en-IN'), sub: 'Active accounts', color: '#2D3F8F' },
                  { label: 'Active Jobs', value: metrics?.activeJobs?.toLocaleString('en-IN'), sub: `${metrics?.todayJobs} posted today`, color: '#0E7F5A' },
                  { label: 'Escrow Held', value: `₹${((metrics?.escrowHeld || 0) / 100).toLocaleString('en-IN')}`, sub: 'Fully secured', color: '#0E7F5A' },
                  { label: 'Payment Success', value: `${metrics?.paymentSuccess}%`, sub: 'This month', color: '#0E7F5A' },
                  { label: 'Active SOS', value: metrics?.activeSOS, sub: 'Needs attention', color: metrics?.activeSOS ? '#B91C1C' : '#0E7F5A' },
                ].map(m => (
                  <div key={m.label} style={{ background: '#1E293B', border: '0.5px solid rgba(255,255,255,0.07)', borderRadius: 12, padding: 14 }}>
                    <div style={{ fontSize: 24, fontWeight: 800, color: m.color }}>{m.value}</div>
                    <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginTop: 3 }}>{m.label}</div>
                    <div style={{ fontSize: 10, color: m.color, marginTop: 3, fontWeight: 600 }}>{m.sub}</div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                {/* Jobs chart */}
                <div style={{ background: '#1E293B', border: '0.5px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#fff', marginBottom: 14 }}>Jobs posted (last 7 days)</div>
                  <ResponsiveContainer width="100%" height={160}>
                    <BarChart data={CHART_JOBS}>
                      <XAxis dataKey="day" tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ background: '#0F172A', border: '0.5px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12, color: '#fff' }} />
                      <Bar dataKey="jobs" fill="#E8470A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Trade breakdown */}
                <div style={{ background: '#1E293B', border: '0.5px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#fff', marginBottom: 14 }}>Jobs by trade</div>
                  <ResponsiveContainer width="100%" height={160}>
                    <PieChart>
                      <Pie data={CHART_TRADES} cx="50%" cy="50%" outerRadius={65} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                        {CHART_TRADES.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: '#0F172A', border: 'none', fontSize: 12, color: '#fff' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* City heatmap */}
              <div style={{ background: '#1E293B', border: '0.5px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: 16, marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#fff', marginBottom: 12 }}>Jobs by city</div>
                {CHART_CITIES.map(c => (
                  <div key={c.city} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', width: 80, flexShrink: 0 }}>{c.city}</div>
                    <div style={{ flex: 1, height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${(c.jobs / 432) * 100}%`, height: '100%', background: '#E8470A', borderRadius: 4, transition: 'width 1s ease' }} />
                    </div>
                    <div style={{ fontSize: 12, color: '#fff', fontWeight: 700, width: 36, textAlign: 'right' }}>{c.jobs}</div>
                  </div>
                ))}
              </div>

              {/* Live activity feed */}
              <div style={{ background: '#1E293B', border: '0.5px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#fff', marginBottom: 10 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#0E7F5A', display: 'inline-block', marginRight: 7, animation: 'pulse 2s infinite' }} />
                  Live activity
                </div>
                <div style={{ fontFamily: 'monospace', fontSize: 11, maxHeight: 200, overflowY: 'auto' }}>
                  {liveEvents.length === 0 ? (
                    <div style={{ color: 'rgba(255,255,255,0.25)' }}>Waiting for events...</div>
                  ) : liveEvents.map((e, i) => (
                    <div key={i} style={{ color: e.startsWith('[SOS]') ? '#F87171' : e.startsWith('[PAY]') ? '#34D399' : 'rgba(255,255,255,0.55)', marginBottom: 4 }}>{e}</div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ── USERS TAB ── */}
          {activeTab === 'users' && (
            <AdminTable
              title="User Management"
              columns={['Name', 'Role', 'KaamScore', 'City', 'KYC', 'Status', 'Actions']}
              rows={(users || []).map((u) => [
                u.name,
                <RoleBadge role={u.role} />,
                <span style={{ color: '#E8470A', fontWeight: 700 }}>{u.kaam_score || '—'}</span>,
                u.location_city || '—',
                u.kyc_status === 'complete' ? <Badge color="green">✓ Done</Badge> : <Badge color="amber">Pending</Badge>,
                u.is_active ? <Badge color="green">Active</Badge> : <Badge color="red">Banned</Badge>,
                <div style={{ display: 'flex', gap: 6 }}>
                  <AdminBtn color="blue">View</AdminBtn>
                  <AdminBtn color="red">Ban</AdminBtn>
                </div>,
              ])}
            />
          )}

          {/* ── JOBS TAB ── */}
          {activeTab === 'jobs' && (
            <AdminTable
              title="Job Management"
              columns={['Title', 'Trade', 'Employer', 'Wage/day', 'City', 'Status', 'Actions']}
              rows={(jobs || []).map((j) => [
                j.title,
                <span style={{ fontSize: 11 }}>⚡ {j.trade_category}</span>,
                j.employer_name || '—',
                <span style={{ color: '#0E7F5A', fontWeight: 700 }}>₹{(j.daily_wage / 100).toLocaleString('en-IN')}</span>,
                j.location_city,
                j.status === 'active' ? <Badge color="green">Active</Badge> : j.status === 'completed' ? <Badge color="blue">Done</Badge> : <Badge color="amber">{j.status}</Badge>,
                <div style={{ display: 'flex', gap: 6 }}>
                  <AdminBtn color="blue">View</AdminBtn>
                  <AdminBtn color="red">Remove</AdminBtn>
                </div>,
              ])}
            />
          )}

          {/* ── SOS TAB ── */}
          {activeTab === 'sos' && (
            <>
              <div style={{ marginBottom: 14 }}>
                {(sosAlerts || []).map((alert) => (
                  <div key={alert.id} style={{ background: 'rgba(185,28,28,0.12)', border: '0.5px solid rgba(185,28,28,0.4)', borderRadius: 14, padding: 16, marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#F87171' }}>🆘 {alert.user_name || `Worker ${alert.user_id?.slice(0, 8)}`}</div>
                      <Badge color="red">LIVE</Badge>
                    </div>
                    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', lineHeight: 1.8 }}>
                      Location: {alert.location_lat?.toFixed(4)}, {alert.location_lng?.toFixed(4)}<br />
                      Triggered: {new Date(alert.created_at).toLocaleTimeString()}<br />
                      Address: {alert.location_address || 'Fetching...'}<br />
                      Emergency contacts: ✓ Notified
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                      <AdminBtn color="green">Mark Resolved</AdminBtn>
                      <AdminBtn color="blue">Call Worker</AdminBtn>
                      <AdminBtn color="amber">Dispatch Help</AdminBtn>
                    </div>
                  </div>
                ))}
                {(!sosAlerts || sosAlerts.length === 0) && (
                  <div style={{ background: '#1E293B', border: '0.5px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: 24, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
                    ✅ No active SOS alerts
                  </div>
                )}
              </div>
            </>
          )}

          {/* ── FRAUD TAB ── */}
          {activeTab === 'fraud' && (
            <>
              {(fraudQueue || []).map((f) => (
                <div key={f.id} style={{ background: 'rgba(180,83,9,0.1)', border: '0.5px solid rgba(180,83,9,0.35)', borderRadius: 14, padding: 16, marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#F59E0B' }}>⚠️ Account #{f.user_id?.slice(0, 8)}</div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#F87171' }}>Score: {f.fraud_score}/100</div>
                  </div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', lineHeight: 1.8, marginBottom: 10 }}>
                    Signals: {(f.signals || []).join(', ')}<br />
                    Status: {f.status} · Flagged: {new Date(f.created_at).toLocaleDateString()}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <AdminBtn color="red">Ban Account</AdminBtn>
                    <AdminBtn color="amber">Investigate</AdminBtn>
                    <AdminBtn color="green">Clear</AdminBtn>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* ── PAYMENTS TAB ── */}
          {activeTab === 'payments' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 10, marginBottom: 16 }}>
                {[
                  { label: 'Escrow held', value: '₹84L', color: '#0E7F5A' },
                  { label: 'Total processed', value: '₹4.2Cr', color: '#E8470A' },
                  { label: 'Success rate', value: '98.2%', color: '#0E7F5A' },
                  { label: 'In disputes', value: '₹42K', color: '#B45309' },
                  { label: 'Advances given', value: '₹8.5L', color: '#2D3F8F' },
                ].map(m => (
                  <div key={m.label} style={{ background: '#1E293B', border: '0.5px solid rgba(255,255,255,0.07)', borderRadius: 12, padding: 14 }}>
                    <div style={{ fontSize: 22, fontWeight: 800, color: m.color }}>{m.value}</div>
                    <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginTop: 3 }}>{m.label}</div>
                  </div>
                ))}
              </div>
              <div style={{ background: '#1E293B', border: '0.5px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#fff', marginBottom: 12 }}>Payment volume (last 7 days)</div>
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={CHART_PAYMENTS}>
                    <XAxis dataKey="day" tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: '#0F172A', border: 'none', fontSize: 12, color: '#fff' }} formatter={(v) => [`₹${v.toLocaleString('en-IN')}`, 'Volume']} />
                    <Line type="monotone" dataKey="amount" stroke="#E8470A" strokeWidth={2} dot={{ fill: '#E8470A', r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}

          {/* ── NOTIFICATIONS TAB ── */}
          {activeTab === 'notifs' && (
            <div style={{ background: '#1E293B', border: '0.5px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 14 }}>Send Bulk Notification</div>
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginBottom: 6 }}>TARGET</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {['All workers', 'All employers', 'Nagpur', 'Mumbai', 'Custom'].map(t => (
                    <button key={t} style={{ padding: '6px 12px', borderRadius: 20, border: '0.5px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}>{t}</button>
                  ))}
                </div>
              </div>
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginBottom: 6 }}>MESSAGE</div>
                <textarea style={{ width: '100%', height: 80, background: 'rgba(255,255,255,0.05)', border: '0.5px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: 12, color: '#fff', fontSize: 13, fontFamily: 'Sora, sans-serif', resize: 'none' as const, outline: 'none' }} placeholder="Notification message in Hindi or English..." />
              </div>
              <button style={{ padding: '12px 24px', background: '#E8470A', color: '#fff', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}>
                Send Notification
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────
function AdminTable({ title, columns, rows }) {
  return (
    <div style={{ background: '#1E293B', border: '0.5px solid rgba(255,255,255,0.07)', borderRadius: 14, overflow: 'hidden' }}>
      <div style={{ padding: '14px 18px', fontSize: 13, fontWeight: 700, color: '#fff', borderBottom: '0.5px solid rgba(255,255,255,0.07)' }}>{title}</div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {columns.map(c => (
                <th key={c} style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase' as const, letterSpacing: '0.4px', padding: '8px 12px', textAlign: 'left' as const, borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri} style={{ transition: 'background 0.1s' }} onMouseOver={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.03)')} onMouseOut={e => (e.currentTarget.style.background = 'transparent')}>
                {row.map((cell, ci) => (
                  <td key={ci} style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', padding: '9px 12px', borderBottom: '0.5px solid rgba(255,255,255,0.04)' }}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Badge({ children, color }: { children: React.ReactNode; color: 'green' | 'amber' | 'red' | 'blue' }) {
  const c = { green: { bg: 'rgba(14,127,90,0.2)', text: '#34D399' }, amber: { bg: 'rgba(180,83,9,0.2)', text: '#F59E0B' }, red: { bg: 'rgba(185,28,28,0.2)', text: '#F87171' }, blue: { bg: 'rgba(45,63,143,0.3)', text: '#93C5FD' } }[color];
  return <span style={{ fontSize: 10, fontWeight: 600, padding: '3px 8px', borderRadius: 20, background: c.bg, color: c.text }}>{children}</span>;
}

function RoleBadge({ role }) {
  return <Badge color={role === 'worker' ? 'amber' : role === 'employer' ? 'blue' : 'green'}>{role}</Badge>;
}

function AdminBtn({ children, color }) {
  const colors = {
    red: { bg: 'rgba(185,28,28,0.2)', text: '#F87171' },
    green: { bg: 'rgba(14,127,90,0.2)', text: '#34D399' },
    blue: { bg: 'rgba(45,63,143,0.25)', text: '#93C5FD' },
    amber: { bg: 'rgba(180,83,9,0.2)', text: '#F59E0B' },
  };
  const c = colors[color] || colors.blue;
  return <button style={{ padding: '6px 12px', background: c.bg, color: c.text, border: 'none', borderRadius: 7, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}>{children}</button>;
}

// ── Mock data (replaced by real API in prod) ──────────────────
const CHART_JOBS = [
  { day: 'Mon', jobs: 182 }, { day: 'Tue', jobs: 241 }, { day: 'Wed', jobs: 198 },
  { day: 'Thu', jobs: 327 }, { day: 'Fri', jobs: 412 }, { day: 'Sat', jobs: 289 }, { day: 'Sun', jobs: 143 },
];
const CHART_PAYMENTS = [
  { day: 'Mon', amount: 840000 }, { day: 'Tue', amount: 1120000 }, { day: 'Wed', amount: 980000 },
  { day: 'Thu', amount: 1540000 }, { day: 'Fri', amount: 2100000 }, { day: 'Sat', amount: 1380000 }, { day: 'Sun', amount: 760000 },
];
const CHART_TRADES = [
  { name: 'Electrician', value: 347 }, { name: 'Plumber', value: 218 },
  { name: 'Driver', value: 412 }, { name: 'Labour', value: 289 }, { name: 'Other', value: 581 },
];
const CHART_CITIES = [
  { city: 'Mumbai', jobs: 432 }, { city: 'Delhi', jobs: 384 }, { city: 'Nagpur', jobs: 347 },
  { city: 'Pune', jobs: 264 }, { city: 'Hyderabad', jobs: 198 },
];
const MOCK_USERS = [
  { id: '1', name: 'Ramesh Kumar', role: 'worker', kaam_score: 847, location_city: 'Nagpur', kyc_status: 'complete', is_active: true },
  { id: '2', name: 'Meena Devi', role: 'worker', kaam_score: 703, location_city: 'Nagpur', kyc_status: 'pending', is_active: true },
  { id: '3', name: 'Suresh Ent.', role: 'employer', kaam_score: null, location_city: 'Nagpur', kyc_status: 'complete', is_active: true },
];
const MOCK_JOBS = [
  { id: '1', title: 'Senior Electrician', trade_category: 'electrician', employer_name: 'Shiv Construction', daily_wage: 80000, location_city: 'Nagpur', status: 'active' },
  { id: '2', title: 'Plumber Emergency', trade_category: 'plumber', employer_name: 'QuickFix', daily_wage: 120000, location_city: 'Nagpur', status: 'active' },
];
const MOCK_FRAUD = [
  { id: '1', user_id: 'abc123456', fraud_score: 94, signals: ['Fake GPS', 'Multiple accounts same phone', 'Rapid applications'], status: 'flagged', created_at: new Date() },
];
const MOCK_SOS = [
  { id: '1', user_id: 'def789', user_name: 'Vikram Singh', location_lat: 21.1458, location_lng: 79.0882, location_address: 'Dharampeth, Nagpur', created_at: new Date() },
];
