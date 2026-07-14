'use strict';
const crypto = require('crypto');
const axios  = require('axios');
const db     = require('../config/database');
const logger = require('../config/logger');
const cfg    = require('../config');
const { ok, fail } = require('../middleware/response');
const { asyncHandler } = require('../middleware/error');

// POST /api/v1/kyc/aadhaar/send-otp
const sendAadhaarOTP = asyncHandler(async (req, res) => {
  const { aadhaarNumber } = req.validated;
  const userId = req.user.userId;

  // Compliance: never store raw Aadhaar — only encrypted hash
  const encHash = encryptAadhaar(aadhaarNumber);

  if (!cfg.isDev) {
    await axios.post(`${cfg.uidai.apiUrl}/otp`,
      { uid: aadhaarNumber, txnId: crypto.randomUUID() },
      { headers: { Authorization: `Bearer ${cfg.uidai.apiKey}` }, timeout: 10000 }
    );
  } else {
    logger.info({ userId }, '[DEV] Skipping UIDAI OTP call');
  }

  await db.query(
    `UPDATE worker_profiles SET aadhaar_hash=$1, kyc_status='aadhaar_pending' WHERE user_id=$2`,
    [encHash, userId]
  );
  return ok(res, { message: 'OTP sent to Aadhaar-linked mobile number' });
});

// POST /api/v1/kyc/aadhaar/verify
const verifyAadhaarOTP = asyncHandler(async (req, res) => {
  const { aadhaarNumber, otp } = req.validated;
  const userId = req.user.userId;

  let aadhaarData = { name: 'Ramesh Kumar', dob: '1990-05-15', gender: 'M', address: 'Nagpur, MH' };
  if (!cfg.isDev) {
    const r = await axios.post(`${cfg.uidai.apiUrl}/verify`,
      { uid: aadhaarNumber, otp },
      { headers: { Authorization: `Bearer ${cfg.uidai.apiKey}` }, timeout: 10000 }
    );
    aadhaarData = r.data;
  }

  await db.query(
    `UPDATE worker_profiles SET aadhaar_verified=true, aadhaar_name=$1, kyc_status='face_pending', updated_at=NOW()
     WHERE user_id=$2`,
    [aadhaarData.name, userId]
  );
  await db.query(
    `UPDATE users SET name=CASE WHEN name LIKE 'User_%' THEN $1 ELSE name END WHERE id=$2`,
    [aadhaarData.name, userId]
  );

  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'KYC_AADHAAR_VERIFIED',$2)`,
    [userId, JSON.stringify({ aadhaarName: aadhaarData.name })]);

  return ok(res, { aadhaarVerified: true, name: aadhaarData.name });
});

// POST /api/v1/kyc/face/verify
const verifyFace = asyncHandler(async (req, res) => {
  const { imageBase64 } = req.body;
  if (!imageBase64) return fail(res, 'NO_IMAGE', 'Face image required', 400);
  if (imageBase64.length > 2 * 1024 * 1024) return fail(res, 'IMAGE_TOO_LARGE', 'Image must be < 1.5 MB', 400);

  const userId = req.user.userId;

  let matchScore = 0.95, isMatch = true;
  if (!cfg.isDev) {
    const r = await axios.post(`${cfg.aiService.url}/face/verify`,
      { userId, imageBase64 },
      { timeout: 20000 }
    );
    matchScore = r.data.data.matchScore;
    isMatch    = r.data.data.isMatch;
  }

  if (!isMatch || matchScore < 0.85) {
    return fail(res, 'FACE_MISMATCH', 'Face does not match Aadhaar record. Ensure good lighting and remove glasses.', 400);
  }

  // Compliance: image deleted immediately — only embedding stored in AI service
  await db.query(
    `UPDATE worker_profiles SET face_verified=true, kyc_status='bank_pending', updated_at=NOW() WHERE user_id=$1`,
    [userId]
  );
  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'KYC_FACE_VERIFIED',$2)`,
    [userId, JSON.stringify({ matchScore })]);

  return ok(res, { faceVerified: true, matchScore });
});

// POST /api/v1/kyc/bank/verify
const verifyBank = asyncHandler(async (req, res) => {
  const { accountNumber, ifsc, upiId } = req.validated;
  const userId = req.user.userId;

  let accountName = 'Verified Account';
  if (!cfg.isDev) {
    const r = await axios.post(
      `https://api.razorpay.com/v1/penny-drop`,
      { account_number: accountNumber, ifsc },
      { auth: { username: process.env.RAZORPAY_KEY_ID, password: process.env.RAZORPAY_KEY_SECRET }, timeout: 15000 }
    );
    accountName = r.data.name;
  }

  await db.query(
    `UPDATE worker_profiles SET bank_verified=true, bank_account=$1, bank_ifsc=$2, upi_id=$3, kyc_status='complete', updated_at=NOW() WHERE user_id=$4`,
    [accountNumber, ifsc, upiId || null, userId]
  );
  await db.query(`UPDATE users SET kyc_status='complete' WHERE id=$1`, [userId]);

  // KaamScore bonus for KYC completion
  await db.query(
    `UPDATE worker_profiles SET kaam_score=LEAST(kaam_score+150,1000) WHERE user_id=$1`,
    [userId]
  );
  await db.query(
    `UPDATE kaam_scores SET kyc_bonus=150, updated_at=NOW() WHERE worker_id=$1`,
    [userId]
  );

  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'KYC_BANK_VERIFIED',$2)`,
    [userId, JSON.stringify({ ifsc, accountName })]);

  return ok(res, { bankVerified: true, kycComplete: true, accountName });
});

// GET /api/v1/kyc/status
const getKycStatus = asyncHandler(async (req, res) => {
  const result = await db.query(
    `SELECT kyc_status, aadhaar_verified, face_verified, bank_verified FROM worker_profiles WHERE user_id=$1`,
    [req.user.userId]
  );
  if (!result.rows[0]) return fail(res, 'NOT_FOUND', 'Worker profile not found', 404);
  return ok(res, result.rows[0]);
});

function encryptAadhaar(aadhaar) {
  const key = Buffer.from(process.env.AADHAAR_ENCRYPT_KEY || '0'.repeat(32), 'hex');
  const iv  = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  const enc  = Buffer.concat([cipher.update(aadhaar, 'utf8'), cipher.final()]);
  return `${iv.toString('hex')}:${enc.toString('hex')}`;
}

module.exports = { sendAadhaarOTP, verifyAadhaarOTP, verifyFace, verifyBank, getKycStatus };
