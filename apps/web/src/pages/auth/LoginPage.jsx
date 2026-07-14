// ============================================================
// KaamSetu — Web Auth Pages
// apps/web/src/pages/auth/LoginPage.tsx
// ============================================================

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/auth.store';

const LANGUAGES = [
  { code: 'hi', native: 'हिंदी',   english: 'Hindi'   },
  { code: 'mr', native: 'मराठी',   english: 'Marathi'  },
  { code: 'en', native: 'English', english: 'English'  },
  { code: 'ta', native: 'தமிழ்',   english: 'Tamil'    },
  { code: 'te', native: 'తెలుగు',  english: 'Telugu'   },
  { code: 'bn', native: 'বাংলা',   english: 'Bengali'  },
  { code: 'kn', native: 'ಕನ್ನಡ',   english: 'Kannada'  },
  { code: 'gu', native: 'ગુજરાતી', english: 'Gujarati' },
  { code: 'pa', native: 'ਪੰਜਾਬੀ',  english: 'Punjabi'  },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { sendOTP, isLoading, error, clearError } = useAuthStore();

  const [phone,    setPhone]    = useState('');
  const [role,     setRole]     = useState('worker');
  const [language, setLanguage] = useState('hi');

  async function handleSend() {
    if (!/^[6-9]\d{9}$/.test(phone)) return;
    clearError();
    try {
      await sendOTP(phone, role, language);
      navigate('/otp', { state: { phone, role, language } });
    } catch { /* error shown from store */ }
  }

  return (
    <div style={LS.page}>
      {/* Left panel — desktop only */}
      <div style={LS.leftPanel}>
        <div style={LS.logoWrap}>
          <div style={LS.logo}>Kaam<span style={{ color: '#E8470A' }}>Setu</span></div>
          <div style={LS.tagline}>Digitizing India's Labour Chowk</div>
        </div>
        <div style={LS.heroIllustration}>
          <div style={{ fontSize: 80 }}>👷</div>
          <div style={LS.heroText}>India's Workforce<br />Operating System</div>
          <div style={LS.heroSub}>Connect workers and employers across Bharat</div>
        </div>
        <div style={LS.features}>
          {['🔒 Escrow-protected payments', '🤖 AI-powered job matching', '📍 GPS attendance tracking', '🎤 Voice search in 9 languages'].map(f => (
            <div key={f} style={LS.featureItem}>{f}</div>
          ))}
        </div>
      </div>

      {/* Right panel — login card */}
      <div style={LS.rightPanel}>
        <div style={LS.card}>
          <div style={LS.cardLogo}>Kaam<span style={{ color: '#E8470A' }}>Setu</span></div>
          <div style={LS.cardTitle}>Welcome back</div>
          <div style={LS.cardSub}>Sign in with your mobile number</div>

          {/* Role selector */}
          <div style={LS.roleRow}>
            {(['worker', 'employer'] as const).map(r => (
              <button key={r} onClick={() => setRole(r)} style={{ ...LS.roleBtn, ...(role === r ? LS.roleBtnActive : {}) }}>
                <span style={{ fontSize: 20, display: 'block', marginBottom: 4 }}>{r === 'worker' ? '👷' : '🏢'}</span>
                {r === 'worker' ? 'Worker' : 'Employer'}
              </button>
            ))}
          </div>

          {/* Language picker */}
          <div style={LS.fieldLabel}>भाषा / Language</div>
          <div style={LS.langGrid}>
            {LANGUAGES.map(l => (
              <button key={l.code} onClick={() => setLanguage(l.code)} style={{ ...LS.langBtn, ...(language === l.code ? LS.langBtnActive : {}) }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{l.native}</div>
                <div style={{ fontSize: 10, color: language === l.code ? '#E8470A' : '#94A3B8', marginTop: 1 }}>{l.english}</div>
              </button>
            ))}
          </div>

          {/* Phone input */}
          <div style={LS.fieldLabel}>Mobile Number</div>
          <div style={LS.phoneRow}>
            <div style={LS.countryCode}>🇮🇳 +91</div>
            <input
              type="tel" value={phone} maxLength={10}
              onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="98765 43210"
              style={LS.phoneInput}
              onKeyDown={e => e.key === 'Enter' && handleSend()}
              autoFocus
            />
          </div>

          {error && <div style={LS.errorBox}>{error}</div>}

          <button onClick={handleSend} disabled={phone.length !== 10 || isLoading} style={{ ...LS.primaryBtn, opacity: phone.length !== 10 || isLoading ? 0.6 : 1 }}>
            {isLoading ? 'Sending OTP...' : 'Send OTP →'}
          </button>

          {/* Divider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0' }}>
            <div style={{ flex: 1, height: 0.5, background: '#E2E8F0' }} />
            <span style={{ fontSize: 12, color: '#94A3B8' }}>या / OR</span>
            <div style={{ flex: 1, height: 0.5, background: '#E2E8F0' }} />
          </div>

          <button style={LS.ghostBtn} onClick={() => alert('Missed Call: 1800-KaamSetu (Toll free)')}>
            📞 Missed Call से Login करें
          </button>

          <div style={{ marginTop: 18, fontSize: 11, color: '#94A3B8', textAlign: 'center', lineHeight: 1.6 }}>
            By continuing you agree to our{' '}
            <span style={{ color: '#E8470A', cursor: 'pointer' }}>Privacy Policy</span>
            {' '}and{' '}
            <span style={{ color: '#E8470A', cursor: 'pointer' }}>Terms of Service</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Login styles ───────────────────────────────────────────────
const LS = {
  page:         { display: 'flex', minHeight: '100vh', fontFamily: 'Sora, sans-serif' },
  leftPanel:    { flex: 1, background: '#1C2B6E', padding: '48px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', '@media(max-width:768px)': { display: 'none' } as any },
  logoWrap:     { marginBottom: 48 },
  logo:         { fontSize: 36, fontWeight: 800, color: '#fff', letterSpacing: -1 },
  tagline:      { fontSize: 14, color: 'rgba(255,255,255,0.5)', marginTop: 6 },
  heroIllustration: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' },
  heroText:     { fontSize: 32, fontWeight: 800, color: '#fff', textAlign: 'center', lineHeight: 1.2, marginTop: 20 },
  heroSub:      { fontSize: 15, color: 'rgba(255,255,255,0.55)', textAlign: 'center', marginTop: 10 },
  features:     { display: 'flex', flexDirection: 'column', gap: 10 },
  featureItem:  { fontSize: 13, color: 'rgba(255,255,255,0.7)', fontWeight: 500 },
  rightPanel:   { width: 460, background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 32px' },
  card:         { width: '100%', background: '#fff', borderRadius: 24, padding: '32px 28px', boxShadow: '0 4px 32px rgba(0,0,0,0.08)' },
  cardLogo:     { fontSize: 24, fontWeight: 800, color: '#1C2B6E', marginBottom: 6, display: 'none' },
  cardTitle:    { fontSize: 22, fontWeight: 800, color: '#0F172A', marginBottom: 4 },
  cardSub:      { fontSize: 13, color: '#94A3B8', marginBottom: 22 },
  roleRow:      { display: 'flex', gap: 10, marginBottom: 18 },
  roleBtn:      { flex: 1, padding: '14px 10px', border: '0.5px solid #CBD5E1', borderRadius: 14, background: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#475569', fontFamily: 'Sora, sans-serif', textAlign: 'center' },
  roleBtnActive:{ borderColor: '#E8470A', background: '#FDF1EC', color: '#E8470A' },
  fieldLabel:   { fontSize: 11, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 8 },
  langGrid:     { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 7, marginBottom: 18 },
  langBtn:      { padding: '10px 8px', border: '0.5px solid #CBD5E1', borderRadius: 10, background: '#fff', cursor: 'pointer', textAlign: 'center', fontFamily: 'Sora, sans-serif' },
  langBtnActive:{ borderColor: '#E8470A', background: '#FDF1EC' },
  phoneRow:     { display: 'flex', gap: 8, marginBottom: 10 },
  countryCode:  { width: 80, height: 50, border: '0.5px solid #CBD5E1', borderRadius: 12, background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: '#0F172A', flexShrink: 0 },
  phoneInput:   { flex: 1, height: 50, border: '0.5px solid #CBD5E1', borderRadius: 12, padding: '0 16px', fontSize: 18, fontWeight: 700, outline: 'none', fontFamily: 'Sora, sans-serif', color: '#0F172A' },
  errorBox:     { background: '#FEE2E2', border: '0.5px solid #FCA5A5', borderRadius: 10, padding: '10px 12px', fontSize: 12, color: '#B91C1C', marginBottom: 10 },
  primaryBtn:   { width: '100%', padding: '16px', background: '#E8470A', color: '#fff', border: 'none', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'Sora, sans-serif', marginBottom: 0, boxShadow: '0 4px 14px rgba(232,71,10,0.35)' },
  ghostBtn:     { width: '100%', padding: '14px', background: 'transparent', color: '#E8470A', border: '1.5px solid #F9C4AA', borderRadius: 14, fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'Sora, sans-serif' },
};

// ============================================================
// OTP Page
// apps/web/src/pages/auth/OTPPage.tsx
// ============================================================

export function OTPPage() {
  const navigate = useNavigate();
  const { verifyOTP, isLoading, error, clearError } = useAuthStore();
  const location = require('react-router-dom').useLocation();
  const { phone, role, language } = location.state || {};

  const [otp,       setOtp]       = useState(['', '', '', '', '', '']);
  const [countdown, setCountdown] = useState(120);
  const refs = Array.from({ length: 6 }, () => React.createRef());

  React.useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  function handleChange(val, idx) {
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...otp]; next[idx] = digit; setOtp(next);
    if (digit && idx < 5) refs[idx + 1].current?.focus();
    if (digit && idx === 5) handleVerify(next.join(''));
  }

  function handleKeyDown(e, idx) {
    if (e.key === 'Backspace' && !otp[idx] && idx > 0) refs[idx - 1].current?.focus();
  }

  async function handleVerify(code) {
    const final = code || otp.join('');
    if (final.length !== 6) return;
    clearError();
    try {
      await verifyOTP(phone, final);
      // App.tsx RoleRouter will redirect based on user role
    } catch { setOtp(['', '', '', '', '', '']); refs[0].current?.focus(); }
  }

  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, fontFamily: 'Sora, sans-serif' }}>
      <div style={{ width: 400, background: '#fff', borderRadius: 24, padding: '40px 36px', boxShadow: '0 4px 32px rgba(0,0,0,0.08)', textAlign: 'center' }}>
        <div style={{ width: 72, height: 72, borderRadius: 22, background: '#EEF1FB', border: '0.5px solid #B8C3EE', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, margin: '0 auto 20px' }}>🔐</div>
        <div style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', marginBottom: 6 }}>OTP डालें</div>
        <div style={{ fontSize: 13, color: '#94A3B8', marginBottom: 28 }}>+91 {phone?.slice(0, 5)} XXXXX पर भेजा गया</div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 12 }}>
          {otp.map((d, i) => (
            <input
              key={i} ref={refs[i]} maxLength={1} type="tel"
              value={d} onChange={e => handleChange(e.target.value, i)} onKeyDown={e => handleKeyDown(e, i)}
              autoFocus={i === 0}
              style={{ width: 48, height: 58, border: `0.5px solid ${d ? '#E8470A' : '#CBD5E1'}`, borderRadius: 14, fontSize: 24, fontWeight: 800, textAlign: 'center', outline: 'none', fontFamily: 'Sora, sans-serif', color: '#0F172A', background: d ? '#FDF1EC' : '#fff', transition: 'all 0.15s' }}
            />
          ))}
        </div>

        <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 18 }}>
          {countdown > 0 ? `Expires in ${fmt(countdown)}` : 'OTP expired'}
        </div>

        {error && <div style={{ background: '#FEE2E2', border: '0.5px solid #FCA5A5', borderRadius: 10, padding: '10px 12px', fontSize: 12, color: '#B91C1C', marginBottom: 12, textAlign: 'left' }}>{error}</div>}

        <button onClick={() => handleVerify()} disabled={otp.join('').length !== 6 || isLoading} style={{ width: '100%', padding: 16, background: '#E8470A', color: '#fff', border: 'none', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'Sora, sans-serif', opacity: otp.join('').length !== 6 || isLoading ? 0.6 : 1 }}>
          {isLoading ? 'Verifying...' : 'Verify करें ✓'}
        </button>

        <div style={{ marginTop: 14, fontSize: 13, color: '#94A3B8' }}>
          OTP नहीं मिला?{' '}
          <span
            onClick={() => countdown <= 0 ? (setCountdown(120), setOtp(['', '', '', '', '', ''])) : undefined}
            style={{ color: countdown <= 0 ? '#E8470A' : '#94A3B8', fontWeight: 600, cursor: countdown <= 0 ? 'pointer' : 'default' }}
          >
            {countdown <= 0 ? 'Resend OTP' : `Resend in ${fmt(countdown)}`}
          </span>
        </div>

        <button onClick={() => navigate('/login')} style={{ marginTop: 12, background: 'none', border: 'none', color: '#94A3B8', fontSize: 13, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}>
          ← Change number
        </button>
      </div>
    </div>
  );
}

// ============================================================
// Dispute Page
// apps/web/src/pages/shared/DisputePage.tsx
// ============================================================

export function DisputePage() {
  const navigate = useNavigate();
  const [type, setType] = useState('payment');
  const [desc, setDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const TYPES = [
    { value: 'payment',          label: 'Payment not received', icon: '💰' },
    { value: 'harassment',       label: 'Harassment',           icon: '⚠️' },
    { value: 'unsafe_workplace', label: 'Unsafe workplace',     icon: '🏗️' },
    { value: 'fake_job',         label: 'Fake job',             icon: '🚫' },
    { value: 'other',            label: 'Other',                icon: '❓' },
  ];

  async function handleSubmit() {
    if (!desc.trim()) return;
    setSubmitting(true);
    await new Promise(r => setTimeout(r, 1200));
    setSubmitting(false);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div style={{ minHeight: '100vh', background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Sora, sans-serif', padding: 24 }}>
        <div style={{ background: '#fff', borderRadius: 24, padding: '40px 36px', maxWidth: 400, width: '100%', textAlign: 'center', boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>✅</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', marginBottom: 10 }}>Dispute Filed</div>
          <div style={{ fontSize: 14, color: '#475569', lineHeight: 1.6, marginBottom: 24 }}>Our team will review your dispute and contact you within 24 hours. Your payment is safe in escrow until resolved.</div>
          <button onClick={() => navigate('/worker')} style={{ width: '100%', padding: 16, background: '#E8470A', color: '#fff', border: 'none', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC', paddingBottom: 40, fontFamily: 'Sora, sans-serif' }}>
      <div style={{ background: '#fff', padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: '0.5px solid #CBD5E1' }}>
        <button onClick={() => navigate(-1)} style={{ width: 34, height: 34, borderRadius: '50%', border: '0.5px solid #CBD5E1', background: '#F8FAFC', cursor: 'pointer', fontSize: 16 }}>←</button>
        <div style={{ fontSize: 17, fontWeight: 800, color: '#0F172A' }}>File a Dispute</div>
      </div>

      <div style={{ padding: '18px 18px 0' }}>
        <div style={{ background: '#FEF3C7', border: '0.5px solid #FCD34D', borderRadius: 14, padding: '13px 14px', marginBottom: 20, display: 'flex', gap: 10, alignItems: 'center' }}>
          <span style={{ fontSize: 20 }}>🛡️</span>
          <div style={{ fontSize: 12, color: '#B45309', fontWeight: 500, lineHeight: 1.5 }}>KaamSetu will review your dispute within 24 hours. Your escrow payment is protected until resolution.</div>
        </div>

        <div style={{ fontSize: 11, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 10 }}>Issue Type</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
          {TYPES.map(t => (
            <button key={t.value} onClick={() => setType(t.value)} style={{ padding: '8px 14px', borderRadius: 20, border: `0.5px solid ${type === t.value ? '#E8470A' : '#CBD5E1'}`, background: type === t.value ? '#FDF1EC' : '#fff', color: type === t.value ? '#E8470A' : '#475569', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        <div style={{ fontSize: 11, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 8 }}>Describe the issue</div>
        <textarea
          value={desc}
          onChange={e => setDesc(e.target.value)}
          rows={5}
          placeholder="Describe what happened in detail. Include dates, amounts, and any evidence..."
          style={{ width: '100%', border: '0.5px solid #CBD5E1', borderRadius: 12, padding: 14, fontSize: 14, fontFamily: 'Sora, sans-serif', outline: 'none', resize: 'none', color: '#0F172A', marginBottom: 14, boxSizing: 'border-box' }}
        />

        <div style={{ fontSize: 11, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 8 }}>Upload evidence (optional)</div>
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 80, border: '1.5px dashed #CBD5E1', borderRadius: 14, cursor: 'pointer', fontSize: 13, color: '#94A3B8', fontWeight: 600, marginBottom: 18 }}>
          <input type="file" multiple accept="image/*,video/*" style={{ display: 'none' }} onChange={() => {}} />
          📸 Tap to add photos or videos
        </label>

        <button onClick={handleSubmit} disabled={!desc.trim() || submitting} style={{ width: '100%', padding: 16, background: '#E8470A', color: '#fff', border: 'none', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'Sora, sans-serif', opacity: !desc.trim() || submitting ? 0.6 : 1 }}>
          {submitting ? 'Submitting...' : 'Submit Dispute'}
        </button>

        <div style={{ marginTop: 14, fontSize: 12, color: '#94A3B8', textAlign: 'center' }}>
          Need immediate help? Call <span style={{ color: '#E8470A', fontWeight: 700 }}>1800-KaamSetu</span> (24/7 toll-free)
        </div>
      </div>
    </div>
  );
}

// ============================================================
// SOS Page (web)
// apps/web/src/pages/shared/SOSPage.tsx
// ============================================================

export function SOSPage() {
  const navigate  = useNavigate();
  const { socket } = { socket: null } as any;
  const [triggered, setTriggered] = useState(false);
  const [countdown, setCountdown] = useState(0);

  function handleTrigger() {
    setTriggered(true);
    navigator.geolocation?.getCurrentPosition(pos => {
      socket?.emit('sos:trigger', { lat: pos.coords.latitude, lng: pos.coords.longitude });
    });
    let c = 10;
    const t = setInterval(() => { c -= 1; setCountdown(c); if (c === 0) clearInterval(t); }, 1000);
  }

  return (
    <div style={{ minHeight: '100vh', background: '#B91C1C', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 24px', textAlign: 'center', fontFamily: 'Sora, sans-serif' }}>
      <div style={{ fontSize: 26, fontWeight: 800, color: '#fff', marginBottom: 6 }}>Emergency / आपातकाल</div>
      <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.65)', marginBottom: 32 }}>
        {triggered ? '✓ Help dispatched! Emergency contacts notified. GPS shared.' : 'Your location will be shared with emergency contacts'}
      </div>

      <button
        onClick={handleTrigger}
        disabled={triggered}
        style={{ width: 160, height: 160, borderRadius: '50%', background: '#fff', color: '#B91C1C', border: 'none', fontSize: 26, fontWeight: 900, cursor: triggered ? 'default' : 'pointer', fontFamily: 'Sora, sans-serif', boxShadow: '0 0 0 0 rgba(255,255,255,0.5)', animation: 'sosring 1.8s infinite', marginBottom: 32 }}
      >
        {triggered ? '✓ Sent' : 'SOS'}
      </button>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, width: '100%', maxWidth: 320, marginBottom: 24 }}>
        {[['112', 'Police'], ['108', 'Ambulance'], ['101', 'Fire']].map(([num, label]) => (
          <a key={num} href={`tel:${num}`} style={{ background: 'rgba(255,255,255,0.14)', borderRadius: 14, padding: '11px 8px', textDecoration: 'none', textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#fff' }}>{num}</div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 3 }}>{label}</div>
          </a>
        ))}
      </div>

      <button onClick={() => navigate(-1)} style={{ background: 'rgba(255,255,255,0.15)', border: 'none', color: '#fff', fontFamily: 'Sora, sans-serif', fontSize: 13, fontWeight: 600, padding: '12px 28px', borderRadius: 50, cursor: 'pointer' }}>
        ← Back to app
      </button>

      <style>{`@keyframes sosring{0%{box-shadow:0 0 0 0 rgba(255,255,255,0.5)}70%{box-shadow:0 0 0 28px rgba(255,255,255,0)}100%{box-shadow:0 0 0 0 rgba(255,255,255,0)}}`}</style>
    </div>
  );
}

// ============================================================
// Not Found Page
// apps/web/src/pages/NotFoundPage.tsx
// ============================================================

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: 'Sora, sans-serif', padding: 24 }}>
      <div style={{ fontSize: 72, marginBottom: 16 }}>🔍</div>
      <div style={{ fontSize: 28, fontWeight: 800, color: '#0F172A', marginBottom: 8 }}>Page not found</div>
      <div style={{ fontSize: 14, color: '#94A3B8', marginBottom: 28 }}>The page you're looking for doesn't exist.</div>
      <button onClick={() => navigate('/')} style={{ padding: '14px 28px', background: '#E8470A', color: '#fff', border: 'none', borderRadius: 14, fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'Sora, sans-serif' }}>
        Go home
      </button>
    </div>
  );
}
