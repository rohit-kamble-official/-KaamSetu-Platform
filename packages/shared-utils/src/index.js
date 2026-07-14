// ============================================================
// KaamSetu — Shared Utilities (JavaScript)
// ============================================================
'use strict';

/** Convert paise to formatted rupee string: 80000 → "₹800" */
function formatCurrency(paise, showDecimal = false) {
  const rupees = paise / 100;
  if (rupees >= 100000) return `₹${(rupees / 100000).toFixed(1)}L`;
  if (rupees >= 1000)   return `₹${(rupees / 1000).toFixed(1)}K`;
  return showDecimal ? `₹${rupees.toFixed(2)}` : `₹${Math.floor(rupees).toLocaleString('en-IN')}`;
}

const toPaise  = (rupees) => Math.round(rupees * 100);
const toRupees = (paise)  => paise / 100;

function getKaamLevel(score) {
  if (score >= 800) return 'expert';
  if (score >= 600) return 'trusted';
  if (score >= 400) return 'rising';
  return 'beginner';
}

function getKaamLevelLabel(score, language = 'en') {
  const level = getKaamLevel(score);
  const labels = {
    en: { beginner: 'Beginner', rising: 'Rising Star', trusted: 'Trusted Pro', expert: 'Expert' },
    hi: { beginner: 'नए', rising: 'उभरता हुआ', trusted: 'विश्वसनीय', expert: 'विशेषज्ञ' },
    mr: { beginner: 'नवीन', rising: 'उदयोन्मुख', trusted: 'विश्वासू', expert: 'तज्ञ' },
  };
  return (labels[language] || labels.en)[level];
}

function getKaamColor(score) {
  const level = getKaamLevel(score);
  return { beginner: '#94A3B8', rising: '#F59E0B', trusted: '#E8470A', expert: '#0E7F5A' }[level];
}

function formatPhone(phone) {
  const digits = phone.replace(/\D/g, '').slice(-10);
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

function maskPhone(phone) {
  return `+91 ${phone.slice(0, 2)}XXX XX${phone.slice(-2)}`;
}

function isValidIndianPhone(phone) {
  return /^[6-9]\d{9}$/.test(phone.replace(/\s/g, ''));
}

function formatDate(date, language = 'en') {
  const d = new Date(date);
  const locales = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN', kn: 'kn-IN', gu: 'gu-IN', pa: 'pa-IN' };
  return d.toLocaleDateString(locales[language] || 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function timeAgo(date, language = 'en') {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  const labels = {
    en: { now: 'Just now', min: 'min ago', mins: 'mins ago', hour: 'hr ago', hours: 'hrs ago', day: 'day ago', days: 'days ago' },
    hi: { now: 'अभी', min: 'मिनट पहले', mins: 'मिनट पहले', hour: 'घंटे पहले', hours: 'घंटे पहले', day: 'दिन पहले', days: 'दिन पहले' },
  };
  const l = labels[language] || labels.en;
  if (mins < 1) return l.now;
  if (mins < 60) return `${mins} ${mins === 1 ? l.min : l.mins}`;
  if (hours < 24) return `${hours} ${hours === 1 ? l.hour : l.hours}`;
  return `${days} ${days === 1 ? l.day : l.days}`;
}

function formatDistance(km, language = 'en') {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const TRADE_ICONS = { electrician: '⚡', plumber: '🔧', painter: '🎨', driver: '🚗', welder: '🔥', carpenter: '🪚', mason: '🧱', cleaner: '🧹', delivery: '📦', labour: '⛏️', security_guard: '🛡️', cook: '👨‍🍳', gardener: '🌿', other: '💼' };
const TRADE_LABELS_HI = { electrician: 'इलेक्ट्रीशियन', plumber: 'प्लंबर', painter: 'पेंटर', driver: 'ड्राइवर', welder: 'वेल्डर', carpenter: 'बढ़ई', mason: 'मिस्त्री', cleaner: 'सफाईकर्मी', delivery: 'डिलीवरी', labour: 'मजदूर', security_guard: 'गार्ड', cook: 'रसोइया', gardener: 'माली', other: 'अन्य' };

function getTradeIcon(trade) { return TRADE_ICONS[trade] || '💼'; }
function getTradeLabelHindi(trade) { return TRADE_LABELS_HI[trade] || trade; }

function isValidAadhaar(aadhaar) { return /^\d{12}$/.test(aadhaar.replace(/\s/g, '')); }
function isValidIFSC(ifsc) { return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.toUpperCase()); }
function isValidGST(gst) { return /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/.test(gst.toUpperCase()); }
function maskAadhaar(aadhaar) { return `XXXX XXXX ${aadhaar.slice(-4)}`; }
function maskBankAccount(account) { return `XXXX${account.slice(-4)}`; }

function getPlatformFee(amount, commissionRate = 0.08) { return Math.floor(amount * commissionRate); }
function getWorkerPayout(amount, commissionRate = 0.08) { return amount - getPlatformFee(amount, commissionRate); }

function computeKaamScore(inputs) {
  return Math.round(Math.min(1000, Math.max(0,
    inputs.attendance * 300 + (inputs.avgRating / 5) * 250 + inputs.punctuality * 150 +
    inputs.completion * 150 + Math.min(inputs.repeatHiring * 10, 50) -
    Math.min(inputs.disputeCount * 50, 150) + (inputs.kycComplete ? 100 : 0)
  )));
}

module.exports = {
  formatCurrency, toPaise, toRupees,
  getKaamLevel, getKaamLevelLabel, getKaamColor,
  formatPhone, maskPhone, isValidIndianPhone,
  formatDate, timeAgo, formatDistance, haversineDistance,
  TRADE_ICONS, TRADE_LABELS_HI, getTradeIcon, getTradeLabelHindi,
  isValidAadhaar, isValidIFSC, isValidGST, maskAadhaar, maskBankAccount,
  getPlatformFee, getWorkerPayout, computeKaamScore,
};
