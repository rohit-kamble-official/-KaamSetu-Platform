// ============================================================
// KaamSetu — Shared Components
// apps/web/src/components/
// ============================================================

// ── JobCard ─────────────────────────────────────────────────
// apps/web/src/components/worker/JobCard.tsx
import React from 'react';

const TRADE_ICONS = {
  electrician: '⚡', plumber: '🔧', painter: '🎨', driver: '🚗',
  welder: '🔥', carpenter: '🪚', mason: '🧱', cleaner: '🧹',
  delivery: '📦', labour: '⛏️', cook: '👨‍🍳', other: '💼',
};



export function JobCard({ job, onClick, onApply, compact }: JobCardProps) {
  const wage = job.dailyWage / 100;
  const isUrgent = job.isUrgent;

  return (
    <div
      onClick={onClick}
      style={{
        background: '#fff', border: '0.5px solid #CBD5E1', borderRadius: 16,
        padding: 14, margin: '0 18px 10px', cursor: 'pointer',
        transition: 'border-color 0.15s, transform 0.15s',
        borderLeft: isUrgent ? '3px solid #B91C1C' : undefined,
      }}
      onMouseOver={(e) => { (e.currentTarget).style.borderColor = '#F9C4AA'; (e.currentTarget).style.transform = 'translateY(-1px)'; }}
      onMouseOut={(e) => { (e.currentTarget).style.borderColor = '#CBD5E1'; (e.currentTarget).style.transform = 'translateY(0)'; }}
    >
      {/* Top row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 9 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <div style={{ width: 38, height: 38, borderRadius: 9, border: '0.5px solid #E2E8F0', background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>
            {TRADE_ICONS[job.tradeCategory] || '💼'}
          </div>
          <div>
            <div style={{ fontSize: 10, color: '#94A3B8', marginBottom: 2 }}>{job.employerName || 'Verified Employer'}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>{job.title}</div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: isUrgent ? 16 : 19, fontWeight: 800, color: isUrgent ? '#B91C1C' : '#0E7F5A' }}>₹{wage.toLocaleString('en-IN')}</div>
          <div style={{ fontSize: 10, color: '#94A3B8' }}>/day</div>
        </div>
      </div>

      {/* Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 9 }}>
        {isUrgent && <Pill color="red">🚨 Urgent</Pill>}
        <Pill color="indigo">{TRADE_ICONS[job.tradeCategory]} {job.tradeCategory}</Pill>
        {job.employerVerified && <Pill color="green">✓ Verified</Pill>}
        {job.distanceKm !== undefined && <Pill color="orange">📍 {job.distanceKm.toFixed(1)} km</Pill>}
        {job.employerRating && <Pill color="amber">⭐ {job.employerRating.toFixed(1)}</Pill>}
        {job.isWomenSafe && <Pill color="green">👩 Women-safe</Pill>}
      </div>

      {/* Footer */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 9, borderTop: '0.5px solid #E2E8F0' }}>
        <div>
          <div style={{ fontSize: 10, color: '#94A3B8', display: 'flex', alignItems: 'center', gap: 3 }}>
            📅 {new Date(job.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {job.durationDays} day{job.durationDays > 1 ? 's' : ''}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 600, color: '#0E7F5A', background: '#E8F7F2', padding: '3px 8px', borderRadius: 5, marginTop: 4 }}>
            🔒 Escrow protected
          </div>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onApply?.(); }}
          style={{ padding: '8px 16px', background: isUrgent ? '#B91C1C' : '#E8470A', color: '#fff', border: 'none', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}
        >
          {isUrgent ? 'Urgent!' : 'Apply'}
        </button>
      </div>
    </div>
  );
}

function Pill({ children, color }: { children; color: 'indigo' | 'green' | 'orange' | 'amber' | 'red' }) {
  const colors = {
    indigo: { bg: '#EEF1FB', text: '#2D3F8F' },
    green: { bg: '#E8F7F2', text: '#0E7F5A' },
    orange: { bg: '#FDF1EC', text: '#E8470A' },
    amber: { bg: '#FEF3C7', text: '#B45309' },
    red: { bg: '#FEE2E2', text: '#B91C1C' },
  };
  const c = colors[color];
  return (
    <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 20, background: c.bg, color: c.text, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      {children}
    </span>
  );
}

// ── KaamScoreRing ─────────────────────────────────────────────
// apps/web/src/components/worker/KaamScoreRing.tsx

export function KaamScoreRing({ score }: KaamScoreRingProps) {
  const circumference = 2 * Math.PI * 33;
  const offset = circumference - (score / 1000) * circumference;
  const level = score >= 800 ? 'Expert' : score >= 600 ? 'Trusted Pro' : score >= 400 ? 'Rising' : 'Beginner';

  return (
    <div style={{ margin: '0 18px 14px', background: '#fff', border: '0.5px solid #CBD5E1', borderRadius: 16, padding: 15, display: 'flex', gap: 15, alignItems: 'center' }}>
      <div style={{ position: 'relative', width: 80, height: 80, flexShrink: 0 }}>
        <svg width="80" height="80" viewBox="0 0 80 80" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="40" cy="40" r="33" fill="none" stroke="#E2E8F0" strokeWidth="7" />
          <circle cx="40" cy="40" r="33" fill="none" stroke="#E8470A" strokeWidth="7" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s ease' }} />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#E8470A', lineHeight: 1 }}>{score}</div>
          <div style={{ fontSize: 8, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.3px', marginTop: 2 }}>Score</div>
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', marginBottom: 9 }}>KaamScore™ — {level}</div>
        {[
          { label: 'Attendance', pct: 92, color: '#0E7F5A' },
          { label: 'Rating', pct: 88, color: '#E8470A' },
          { label: 'Punctuality', pct: 79, color: '#E8470A' },
          { label: 'Completion', pct: 96, color: '#0E7F5A' },
        ].map((bar) => (
          <div key={bar.label} style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5 }}>
            <div style={{ fontSize: 10, color: '#94A3B8', width: 58, flexShrink: 0 }}>{bar.label}</div>
            <div style={{ flex: 1, height: 5, background: '#E2E8F0', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{ width: `${bar.pct}%`, height: '100%', borderRadius: 3, background: bar.color, transition: 'width 1s ease' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── SOSButton ─────────────────────────────────────────────────
// apps/web/src/components/common/SOSButton.tsx
import { useState } from 'react';
import { useSocket } from '../../providers/SocketProvider';

export function SOSButton() {
  const [showModal, setShowModal] = useState(false);
  const [triggered, setTriggered] = useState(false);
  const { triggerSOS } = useSocket();

  function handleSOS() {
    navigator.geolocation?.getCurrentPosition((pos) => {
      triggerSOS(pos.coords.latitude, pos.coords.longitude);
      setTriggered(true);
      setTimeout(() => { setTriggered(false); setShowModal(false); }, 5000);
    });
  }

  return (
    <>
      <button onClick={() => setShowModal(true)} style={{ height: 30, padding: '0 12px', borderRadius: 20, background: '#B91C1C', color: '#fff', border: 'none', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}>
        SOS
      </button>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(185,28,28,0.96)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 24px', textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#fff', marginBottom: 6 }}>Emergency / आपातकाल</div>
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.65)', marginBottom: 24 }}>Your location will be shared with emergency contacts</div>
          <button onClick={handleSOS} style={{ width: 140, height: 140, borderRadius: '50%', background: '#fff', color: '#B91C1C', border: 'none', fontSize: triggered ? 16 : 22, fontWeight: 900, cursor: 'pointer', fontFamily: 'Sora, sans-serif', animation: 'sos-pulse 1.8s infinite' }}>
            {triggered ? '✓ Sent!' : 'SOS'}
          </button>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, width: '100%', margin: '24px 0' }}>
            {[['112','Police'],['108','Ambulance'],['101','Fire']].map(([num, label]) => (
              <a key={num} href={`tel:${num}`} style={{ background: 'rgba(255,255,255,0.12)', borderRadius: 12, padding: 10, textDecoration: 'none', textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#fff' }}>{num}</div>
                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)', marginTop: 2 }}>{label}</div>
              </a>
            ))}
          </div>
          <button onClick={() => setShowModal(false)} style={{ background: 'rgba(255,255,255,0.15)', border: 'none', color: '#fff', fontFamily: 'Sora, sans-serif', fontSize: 13, fontWeight: 600, padding: '11px 28px', borderRadius: 50, cursor: 'pointer' }}>
            ← Back to app
          </button>
        </div>
      )}
    </>
  );
}

// ── BottomNav ─────────────────────────────────────────────────
// apps/web/src/components/layout/BottomNav.tsx
import { useNavigate, useLocation } from 'react-router-dom';

const WORKER_NAV = [
  { icon: '🏠', label: 'Home', path: '/worker' },
  { icon: '💼', label: 'Jobs', path: '/worker/jobs' },
  { icon: '📅', label: 'Schedule', path: '/worker/schedule' },
  { icon: '💬', label: 'Chat', path: '/chat' },
  { icon: '👤', label: 'Profile', path: '/worker/profile' },
];

const EMPLOYER_NAV = [
  { icon: '🏠', label: 'Home', path: '/employer' },
  { icon: '➕', label: 'Post Job', path: '/employer/post-job' },
  { icon: '👥', label: 'Workers', path: '/employer/applicants' },
  { icon: '💬', label: 'Chat', path: '/chat' },
  { icon: '👤', label: 'Profile', path: '/employer/profile' },
];


export function BottomNav({ role = 'worker' }: BottomNavProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const nav = role === 'worker' ? WORKER_NAV : EMPLOYER_NAV;

  return (
    <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#fff', borderTop: '0.5px solid #CBD5E1', display: 'flex', zIndex: 100, paddingBottom: 'env(safe-area-inset-bottom,8px)' }}>
      {nav.map((item) => {
        const isActive = location.pathname === item.path || (item.path !== '/worker' && item.path !== '/employer' && location.pathname.startsWith(item.path));
        return (
          <button key={item.label} onClick={() => navigate(item.path)} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '7px 0', background: 'none', border: 'none', cursor: 'pointer', transition: 'transform 0.12s' }}>
            <span style={{ fontSize: 21, filter: isActive ? 'none' : 'grayscale(100%) opacity(40%)' }}>{item.icon}</span>
            <span style={{ fontSize: 9, fontWeight: 600, color: isActive ? '#E8470A' : '#94A3B8', fontFamily: 'Sora, sans-serif' }}>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ── VoiceSearchBar ────────────────────────────────────────────
// apps/web/src/components/worker/VoiceSearchBar.tsx

export function VoiceSearchBar({ isListening, onStart, onStop, language }: VoiceSearchBarProps) {
  const placeholders = {
    hi: '"Kal electrician ka kaam chahiye"',
    en: '"Find electrician work tomorrow"',
    mr: '"Udya electrician kaam pahije"',
    ta: '"Naalaiku electrician velai vendam"',
  };

  return (
    <div
      onClick={isListening ? onStop : onStart}
      style={{ margin: '0 18px 13px', background: '#FDF1EC', border: `0.5px solid ${isListening ? '#E8470A' : '#F9C4AA'}`, borderRadius: 12, padding: '11px 13px', display: 'flex', alignItems: 'center', gap: 11, cursor: 'pointer', transition: 'border-color 0.15s' }}
    >
      <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#E8470A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, animation: isListening ? 'pulse 1s infinite' : undefined }}>
        <span style={{ fontSize: 17, color: '#fff' }}>{isListening ? '⏹' : '🎤'}</span>
      </div>
      <div>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#E8470A' }}>{isListening ? 'Listening... tap to stop' : 'Voice search — बोलकर ढूंढें'}</div>
        <div style={{ fontSize: 10, color: '#475569', marginTop: 1 }}>{placeholders[language] || placeholders.hi}</div>
      </div>
      <div style={{ marginLeft: 'auto', fontSize: 10, background: '#fff', border: '0.5px solid #CBD5E1', borderRadius: 5, padding: '2px 7px', color: '#94A3B8' }}>AI</div>
    </div>
  );
}

// ── NotificationBell ──────────────────────────────────────────
// apps/web/src/components/common/NotificationBell.tsx
export function NotificationBell() {
  const [count] = useState(3);
  return (
    <button style={{ position: 'relative', width: 34, height: 34, borderRadius: '50%', border: '0.5px solid #CBD5E1', background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: 16 }}>
      🔔
      {count > 0 && (
        <span style={{ position: 'absolute', top: -2, right: -2, width: 14, height: 14, borderRadius: '50%', background: '#E8470A', color: '#fff', fontSize: 8, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px solid #fff' }}>
          {count}
        </span>
      )}
    </button>
  );
}
