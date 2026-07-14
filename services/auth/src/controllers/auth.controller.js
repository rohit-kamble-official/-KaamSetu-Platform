'use strict';
const crypto  = require('crypto');
const axios   = require('axios');
const db      = require('../config/database');
const redis   = require('../config/redis');
const logger  = require('../config/logger');
const cfg     = require('../config');
const { generateTokens } = require('@kaamsetu/shared-auth');
const { ok, fail }       = require('../middleware/response');
const { asyncHandler }   = require('../middleware/error');

const OTP_KEY      = (phone) => `otp:${phone}`;
const COOLDOWN_KEY = (phone) => `otp:cooldown:${phone}`;

// POST /api/v1/auth/send-otp
const sendOTP = asyncHandler(async (req, res) => {
  const { phone, role, language } = req.validated;

  const cooldown = await redis.get(COOLDOWN_KEY(phone));
  if (cooldown) return fail(res, 'OTP_COOLDOWN', 'Please wait 60 seconds before requesting another OTP', 429);

  const otp = cfg.isDev ? cfg.otp.devOtp : crypto.randomInt(100000, 999999).toString();
  await redis.setEx(OTP_KEY(phone),      cfg.otp.ttlSeconds,      JSON.stringify({ otp, role, language, attempts: 0, createdAt: Date.now() }));
  await redis.setEx(COOLDOWN_KEY(phone), cfg.otp.cooldownSeconds, '1');

  if (!cfg.isDev && cfg.msg91.authKey) {
    await sendViaMSG91(phone, otp, language);
  } else {
    logger.info({ phone, otp }, '[DEV] OTP generated');
  }

  return ok(res, { message: 'OTP sent successfully', expiresIn: cfg.otp.ttlSeconds, maskedPhone: `+91 XXXXX${phone.slice(-5)}` });
});

// POST /api/v1/auth/verify-otp
const verifyOTP = asyncHandler(async (req, res) => {
  const { phone, otp, deviceId, fcmToken, platform } = req.validated;

  const stored = await redis.get(OTP_KEY(phone));
  if (!stored) return fail(res, 'OTP_EXPIRED', 'OTP expired or not found. Request a new one.', 400);

  const otpData = JSON.parse(stored);
  otpData.attempts += 1;

  if (otpData.attempts > cfg.otp.maxAttempts) {
    await redis.del(OTP_KEY(phone));
    return fail(res, 'OTP_MAX_ATTEMPTS', 'Too many failed attempts. Request a new OTP.', 429);
  }

  if (otpData.otp !== otp) {
    await redis.setEx(OTP_KEY(phone), cfg.otp.ttlSeconds, JSON.stringify(otpData));
    return fail(res, 'OTP_INVALID', `Invalid OTP. ${cfg.otp.maxAttempts - otpData.attempts} attempts remaining.`, 401);
  }

  await redis.del(OTP_KEY(phone));

  const user = await upsertUser(phone, otpData.role, otpData.language, deviceId, fcmToken, platform);
  const tokens = generateTokens({ userId: user.id, phone: user.phone, role: user.role });

  await redis.setEx(`refresh:${user.id}`, 30 * 24 * 3600, tokens.refreshToken);

  await db.query(
    `INSERT INTO audit_logs (user_id, action, ip_address, user_agent, metadata)
     VALUES ($1,'LOGIN_OTP',$2,$3,$4)`,
    [user.id, req.ip, req.headers['user-agent']?.slice(0,200), JSON.stringify({ deviceId, platform })]
  );

  logger.info({ userId: user.id, role: user.role }, 'User logged in');
  return ok(res, { user: sanitizeUser(user), ...tokens });
});

// POST /api/v1/auth/refresh
const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken: token } = req.validated;
  const jwt = require('jsonwebtoken');

  const isBlacklisted = await redis.get(`blacklist:${token}`);
  if (isBlacklisted) return fail(res, 'TOKEN_REVOKED', 'Token has been revoked', 401);

  let payload;
  try { payload = jwt.verify(token, cfg.jwt.refreshSecret); }
  catch { return fail(res, 'TOKEN_INVALID', 'Invalid or expired refresh token', 401); }

  const stored = await redis.get(`refresh:${payload.userId}`);
  if (stored !== token) return fail(res, 'TOKEN_REUSED', 'Refresh token already rotated', 401);

  const result = await db.query('SELECT id,phone,role,language,kyc_status,is_active FROM users WHERE id=$1 AND is_active=true', [payload.userId]);
  if (!result.rows[0]) return fail(res, 'USER_NOT_FOUND', 'User not found', 401);

  await redis.setEx(`blacklist:${token}`, 30 * 24 * 3600, '1');
  const tokens = generateTokens({ userId: result.rows[0].id, phone: result.rows[0].phone, role: result.rows[0].role });
  await redis.setEx(`refresh:${result.rows[0].id}`, 30 * 24 * 3600, tokens.refreshToken);

  return ok(res, tokens);
});

// POST /api/v1/auth/logout
const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.validated;
  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    await redis.setEx(`blacklist:${token}`, 16 * 60, '1');
  }
  if (refreshToken) {
    await redis.setEx(`blacklist:${refreshToken}`, 30 * 24 * 3600, '1');
    if (req.user?.userId) await redis.del(`refresh:${req.user.userId}`);
  }

  await db.query(`INSERT INTO audit_logs (user_id, action, ip_address) VALUES ($1,'LOGOUT',$2)`, [req.user?.userId, req.ip]);
  return ok(res, { message: 'Logged out successfully' });
});

// GET /api/v1/auth/me
const getMe = asyncHandler(async (req, res) => {
  const result = await db.query(
    `SELECT u.id, u.phone, u.name, u.role, u.language, u.kyc_status, u.is_active, u.created_at,
     CASE WHEN u.role='worker'   THEN row_to_json(wp.*) ELSE NULL END AS worker_profile,
     CASE WHEN u.role='employer' THEN row_to_json(ep.*) ELSE NULL END AS employer_profile
     FROM users u
     LEFT JOIN worker_profiles   wp ON wp.user_id=u.id
     LEFT JOIN employer_profiles ep ON ep.user_id=u.id
     WHERE u.id=$1`,
    [req.user.userId]
  );
  if (!result.rows[0]) return fail(res, 'NOT_FOUND', 'User not found', 404);
  return ok(res, result.rows[0]);
});

// ─── Helpers ────────────────────────────────────────────────
async function upsertUser(phone, role, language, deviceId, fcmToken, platform) {
  const result = await db.query(
    `INSERT INTO users (phone,role,language,name) VALUES ($1,$2,$3,$4)
     ON CONFLICT (phone) DO UPDATE SET language=$3, updated_at=NOW()
     RETURNING *`,
    [phone, role, language, `User_${phone.slice(-4)}`]
  );
  const user = result.rows[0];

  if (role === 'worker') {
    await db.query(
      `INSERT INTO worker_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [user.id]
    );
    await db.query(
      `INSERT INTO kaam_scores (worker_id) VALUES ($1) ON CONFLICT (worker_id) DO NOTHING`,
      [user.id]
    );
  } else if (role === 'employer') {
    await db.query(
      `INSERT INTO employer_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [user.id]
    );
  }

  if (deviceId) {
    await db.query(
      `INSERT INTO user_devices (user_id, device_id, fcm_token, platform, last_seen)
       VALUES ($1,$2,$3,$4,NOW())
       ON CONFLICT (user_id,device_id) DO UPDATE SET fcm_token=$3, last_seen=NOW()`,
      [user.id, deviceId, fcmToken || null, platform || null]
    );
  }

  return user;
}

function sanitizeUser(user) {
  const { ...safe } = user;
  delete safe.aadhaar_hash;
  delete safe.bank_account;
  delete safe.bank_ifsc;
  return safe;
}

async function sendViaMSG91(phone, otp, language) {
  const messages = {
    hi: `आपका KaamSetu OTP है: ${otp}। 2 मिनट में expire होगा। किसी को न बताएं।`,
    en: `Your KaamSetu OTP: ${otp}. Valid 2 mins. Do NOT share.`,
    mr: `तुमचा KaamSetu OTP: ${otp}। 2 मिनिटांत expire होईल।`,
    ta: `உங்கள் KaamSetu OTP: ${otp}. 2 நிமிடம் செல்லுபடியாகும்.`,
    te: `మీ KaamSetu OTP: ${otp}. 2 నిమిషాలు వ్యాలిడ్.`,
    bn: `আপনার KaamSetu OTP: ${otp}. ২ মিনিট বৈধ।`,
    kn: `ನಿಮ್ಮ KaamSetu OTP: ${otp}. 2 ನಿಮಿಷ ಮಾನ್ಯ.`,
    gu: `તમારો KaamSetu OTP: ${otp}. 2 મિનિટ માટે માન્ય.`,
    pa: `ਤੁਹਾਡਾ KaamSetu OTP: ${otp}. 2 ਮਿੰਟ ਲਈ ਵੈਧ।`,
  };

  await axios.post('https://api.msg91.com/api/v5/otp', {
    authkey: cfg.msg91.authKey,
    mobile:  `91${phone}`,
    message: messages[language] || messages.en,
    sender:  cfg.msg91.sender,
    otp,
  }, { timeout: 8000 });
}

module.exports = { sendOTP, verifyOTP, refreshToken, logout, getMe };
