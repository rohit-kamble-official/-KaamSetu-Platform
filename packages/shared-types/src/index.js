// ============================================================
// KaamSetu — Shared Constants (JavaScript)
// Types removed; use JSDoc comments in consuming files
// ============================================================
'use strict';

const LANGUAGE_NAMES = {
  hi: 'हिंदी', mr: 'मराठी', en: 'English',
  ta: 'தமிழ்', te: 'తెలుగు', bn: 'বাংলা',
  kn: 'ಕನ್ನಡ', gu: 'ગુજરાતી', pa: 'ਪੰਜਾਬੀ',
};

const TRADE_CATEGORIES = ['electrician','plumber','painter','driver','welder','carpenter','mason','cleaner','delivery','labour','security_guard','cook','gardener','other'];

const USER_ROLES = ['worker', 'employer', 'admin', 'super_admin'];

const KYC_STATUSES = ['none', 'aadhaar_pending', 'face_pending', 'bank_pending', 'complete'];

const JOB_STATUSES = ['draft', 'active', 'paused', 'filled', 'completed', 'cancelled', 'disputed'];

const PAYMENT_STATUSES = ['pending', 'held_escrow', 'released', 'refunded', 'disputed', 'failed'];

const NOTIFICATION_TYPES = ['job_match','application_update','payment_released','payment_received','sos_alert','kyc_update','chat_message','schedule_reminder','training_complete'];

const LANGUAGES = ['hi', 'mr', 'en', 'ta', 'te', 'bn', 'kn', 'gu', 'pa'];

module.exports = {
  LANGUAGE_NAMES,
  TRADE_CATEGORIES,
  USER_ROLES,
  KYC_STATUSES,
  JOB_STATUSES,
  PAYMENT_STATUSES,
  NOTIFICATION_TYPES,
  LANGUAGES,
};
