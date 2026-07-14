'use strict';
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { Kafka } = require('kafkajs');
const crypto  = require('crypto');
const db      = require('../config/database');
const redis   = require('../config/redis');
const logger  = require('../config/logger');
const { ok, fail, created, paginated } = require('../middleware/response');
const { asyncHandler } = require('../middleware/error');

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'ap-south-1',
  credentials: { accessKeyId: process.env.AWS_ACCESS_KEY, secretAccessKey: process.env.AWS_SECRET_KEY },
});
const BUCKET = process.env.AWS_BUCKET || 'kaamsetu-dev-media';

let producer;
(async () => {
  const kafka = new Kafka({ clientId: 'user-service', brokers: [process.env.KAFKA_BROKER || 'localhost:9092'] });
  producer = kafka.producer();
  await producer.connect();
})().catch(e => logger.warn(e, 'Kafka producer not available'));

async function uploadS3(buf, mime, folder) {
  const ext = mime.split('/')[1]?.replace('jpeg','jpg') || 'bin';
  const key = `${folder}/${crypto.randomUUID()}.${ext}`;
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buf, ContentType: mime, CacheControl: 'max-age=31536000' }));
  return `https://${BUCKET}.s3.${process.env.AWS_REGION||'ap-south-1'}.amazonaws.com/${key}`;
}

async function emit(topic, key, payload) {
  try { await producer?.send({ topic, messages: [{ key, value: JSON.stringify(payload) }] }); }
  catch(e) { logger.warn(e, `Kafka emit failed: ${topic}`); }
}

// GET /api/v1/users/me
const getMe = asyncHandler(async (req, res) => {
  const cacheKey = `user:${req.user.userId}`;
  const cached = await redis.get(cacheKey);
  if (cached) return res.json(JSON.parse(cached));
  const r = await db.query(
    `SELECT u.id, u.phone, u.name, u.role, u.language, u.kyc_status, u.is_active, u.created_at,
     CASE WHEN u.role='worker'   THEN row_to_json(wp.*) ELSE NULL END AS worker_profile,
     CASE WHEN u.role='employer' THEN row_to_json(ep.*) ELSE NULL END AS employer_profile
     FROM users u
     LEFT JOIN worker_profiles   wp ON wp.user_id=u.id
     LEFT JOIN employer_profiles ep ON ep.user_id=u.id
     WHERE u.id=$1`, [req.user.userId]
  );
  if (!r.rows[0]) return fail(res, 'NOT_FOUND', 'User not found', 404);
  const resp = { success:true, data: r.rows[0] };
  await redis.setEx(cacheKey, 300, JSON.stringify(resp));
  return res.json(resp);
});

// PATCH /api/v1/users/me
const updateMe = asyncHandler(async (req, res) => {
  const { userId, role } = req.user;
  const d = req.body;
  const bust = () => redis.del(`user:${userId}`);

  if (d.name || d.language) {
    const sets = []; const vals = []; let i = 1;
    if (d.name)     { sets.push(`name=$${i++}`);     vals.push(d.name.slice(0,100)); }
    if (d.language) { sets.push(`language=$${i++}`); vals.push(d.language); }
    vals.push(userId);
    await db.query(`UPDATE users SET ${sets.join(',')} WHERE id=$${i}`, vals);
  }
  if (role === 'worker') {
    const sets = []; const vals = []; let i = 1;
    const allowed = ['trade_category','experience_years','daily_rate_min','daily_rate_max','location_city','bio','availability_status'];
    for (const [k,v] of Object.entries(d)) {
      if (allowed.includes(k)) { sets.push(`${k}=$${i++}`); vals.push(v); }
    }
    if (d.skills) { sets.push(`skills=$${i++}`); vals.push(d.skills); }
    if (sets.length) { vals.push(userId); await db.query(`UPDATE worker_profiles SET ${sets.join(',')} WHERE user_id=$${i}`, vals); }
  }
  if (role === 'employer') {
    const sets = []; const vals = []; let i = 1;
    const allowed = ['company_name','business_type','gst_number'];
    for (const [k,v] of Object.entries(d)) {
      if (allowed.includes(k)) { sets.push(`${k}=$${i++}`); vals.push(v); }
    }
    if (sets.length) { vals.push(userId); await db.query(`UPDATE employer_profiles SET ${sets.join(',')} WHERE user_id=$${i}`, vals); }
  }
  await bust();
  await emit('worker.profile_updated', userId, { workerId: userId });
  return ok(res, { message: 'Profile updated' });
});

// POST /api/v1/users/me/photo
const uploadPhoto = asyncHandler(async (req, res) => {
  if (!req.file) return fail(res, 'NO_FILE', 'Photo required', 400);
  const url = await uploadS3(req.file.buffer, req.file.mimetype, `profiles/${req.user.userId}`);
  await db.query('UPDATE worker_profiles SET profile_photo_url=$1 WHERE user_id=$2', [url, req.user.userId]);
  await redis.del(`user:${req.user.userId}`);
  return ok(res, { photoUrl: url });
});

// POST /api/v1/users/me/work-proof
const uploadWorkProof = asyncHandler(async (req, res) => {
  if (!req.file) return fail(res, 'NO_FILE', 'Media file required', 400);
  const { skillName = 'General', description = '' } = req.body;
  const url = await uploadS3(req.file.buffer, req.file.mimetype, `work-proofs/${req.user.userId}`);
  await db.query(
    `INSERT INTO skill_assessments (worker_id, skill_name, video_url) VALUES ($1,$2,$3)`,
    [req.user.userId, skillName, url]
  );
  await emit('skill.proof_uploaded', req.user.userId, { workerId: req.user.userId, skillName, mediaUrl: url, description });
  return created(res, { mediaUrl: url, message: 'Work proof uploaded. AI review in progress.' });
});

// GET /api/v1/users/:id/worker  (public worker profile)
const getWorkerProfile = asyncHandler(async (req, res) => {
  const r = await db.query(
    `SELECT u.name, u.phone, wp.*,
     (SELECT json_agg(rv ORDER BY rv.created_at DESC) FROM (SELECT * FROM reviews WHERE reviewee_id=wp.user_id LIMIT 5) rv) AS reviews,
     (SELECT json_agg(c.*) FROM certificates c WHERE c.worker_id=wp.user_id AND c.is_verified=true) AS certificates,
     (SELECT json_agg(sa.*) FROM skill_assessments sa WHERE sa.worker_id=wp.user_id AND sa.score IS NOT NULL) AS assessments
     FROM worker_profiles wp JOIN users u ON u.id=wp.user_id
     WHERE wp.user_id=$1 AND u.is_active=true`, [req.params.id]
  );
  if (!r.rows[0]) return fail(res, 'NOT_FOUND', 'Worker not found', 404);
  const w = r.rows[0]; delete w.aadhaar_hash; delete w.bank_account; delete w.bank_ifsc;
  return ok(res, w);
});

// GET /api/v1/users/leaderboard
const getLeaderboard = asyncHandler(async (req, res) => {
  const { city, trade, limit = '20', page = '1' } = req.query;
  const cKey = `leaderboard:${city||'all'}:${trade||'all'}:${page}`;
  const cached = await redis.get(cKey);
  if (cached) return res.json(JSON.parse(cached));

  const conds = ["u.is_active=true","wp.aadhaar_verified=true"]; const vals = []; let i = 1;
  if (city)  { conds.push(`wp.location_city ILIKE $${i++}`); vals.push(`%${city}%`); }
  if (trade) { conds.push(`wp.trade_category=$${i++}`);      vals.push(trade); }
  const lim = Math.min(parseInt(limit)||20, 50);
  const off = (parseInt(page)-1) * lim;
  vals.push(lim, off);

  const r = await db.query(
    `SELECT wp.user_id, u.name, wp.kaam_score, wp.trade_category, wp.total_jobs_done, wp.average_rating, wp.location_city, wp.profile_photo_url,
     RANK() OVER (ORDER BY wp.kaam_score DESC) AS rank
     FROM worker_profiles wp JOIN users u ON u.id=wp.user_id
     WHERE ${conds.join(' AND ')} ORDER BY wp.kaam_score DESC LIMIT $${i} OFFSET $${i+1}`, vals
  );
  const resp = { success:true, data: r.rows };
  await redis.setEx(cKey, 180, JSON.stringify(resp));
  return res.json(resp);
});

// POST /api/v1/users/me/location
const updateLocation = asyncHandler(async (req, res) => {
  const { lat, lng } = req.body;
  if (typeof lat !== 'number' || typeof lng !== 'number') return fail(res, 'INVALID', 'lat/lng required as numbers', 400);
  await db.query(
    `UPDATE worker_profiles SET last_location=ST_SetSRID(ST_MakePoint($1,$2),4326), last_seen=NOW() WHERE user_id=$3`,
    [lng, lat, req.user.userId]
  );
  return ok(res, { updated: true });
});

// POST /api/v1/users/me/availability
const updateAvailability = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['available','busy','offline'].includes(status)) return fail(res, 'INVALID_STATUS', 'Status must be available/busy/offline', 400);
  await db.query('UPDATE worker_profiles SET availability_status=$1 WHERE user_id=$2', [status, req.user.userId]);
  await redis.del(`user:${req.user.userId}`);
  return ok(res, { status });
});

// POST /api/v1/users/me/emergency-contact
const addEmergencyContact = asyncHandler(async (req, res) => {
  const { name, phone, relationship } = req.body;
  if (!name || !phone) return fail(res, 'VALIDATION_ERROR', 'name and phone are required', 400);
  if (!/^[6-9]\d{9}$/.test(phone)) return fail(res, 'INVALID_PHONE', 'Invalid Indian phone number', 400);
  const r = await db.query(
    `INSERT INTO emergency_contacts (user_id,name,contact_phone,relationship) VALUES ($1,$2,$3,$4) RETURNING *`,
    [req.user.userId, name, phone, relationship||null]
  );
  return created(res, r.rows[0]);
});

// GET /api/v1/users/me/emergency-contacts
const getEmergencyContacts = asyncHandler(async (req, res) => {
  const r = await db.query('SELECT * FROM emergency_contacts WHERE user_id=$1 ORDER BY created_at', [req.user.userId]);
  return ok(res, r.rows);
});

// DELETE /api/v1/users/me/emergency-contact/:id
const deleteEmergencyContact = asyncHandler(async (req, res) => {
  await db.query('DELETE FROM emergency_contacts WHERE id=$1 AND user_id=$2', [req.params.id, req.user.userId]);
  return ok(res, { deleted: true });
});

// POST /api/v1/users/me/refer
const createReferral = asyncHandler(async (req, res) => {
  const { phone } = req.body;
  if (!phone || !/^[6-9]\d{9}$/.test(phone)) return fail(res, 'INVALID_PHONE', 'Invalid phone', 400);
  const self = await db.query('SELECT phone FROM users WHERE id=$1', [req.user.userId]);
  if (self.rows[0]?.phone === phone) return fail(res, 'SELF_REFERRAL', 'Cannot refer yourself', 400);
  try {
    const r = await db.query(
      `INSERT INTO referrals (referrer_id, referred_phone) VALUES ($1,$2) RETURNING *`,
      [req.user.userId, phone]
    );
    return created(res, r.rows[0]);
  } catch { return fail(res, 'ALREADY_REFERRED', 'This number has already been referred by you', 409); }
});

// GET /api/v1/users/me/referrals
const getReferrals = asyncHandler(async (req, res) => {
  const r = await db.query(
    `SELECT r.*, u.name AS referred_name FROM referrals r LEFT JOIN users u ON u.id=r.referred_user_id
     WHERE r.referrer_id=$1 ORDER BY r.created_at DESC`, [req.user.userId]
  );
  const bonus = r.rows.filter(x => x.status === 'bonus_paid').length * 20000;
  return ok(res, { referrals: r.rows, totalBonusPaise: bonus });
});

// GET /api/v1/users/me/notifications
const getNotifications = asyncHandler(async (req, res) => {
  const { page = '1', limit = '20' } = req.query;
  const lim = Math.min(parseInt(limit)||20, 50);
  const off = (parseInt(page)-1) * lim;
  const r = await db.query(
    `SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
    [req.user.userId, lim, off]
  );
  const unread = await db.query('SELECT COUNT(*) FROM notifications WHERE user_id=$1 AND is_read=false', [req.user.userId]);
  return ok(res, { notifications: r.rows, unreadCount: parseInt(unread.rows[0].count) });
});

// PATCH /api/v1/users/me/notifications/read
const markNotificationsRead = asyncHandler(async (req, res) => {
  const { ids } = req.body; // optional array
  if (ids?.length) {
    await db.query(`UPDATE notifications SET is_read=true, read_at=NOW() WHERE id=ANY($1) AND user_id=$2`, [ids, req.user.userId]);
  } else {
    await db.query(`UPDATE notifications SET is_read=true, read_at=NOW() WHERE user_id=$1 AND is_read=false`, [req.user.userId]);
  }
  return ok(res, { updated: true });
});

// GET /api/v1/users/:id/kaam-score
const getKaamScore = asyncHandler(async (req, res) => {
  const r = await db.query(
    `SELECT ks.*, wp.kaam_score, wp.total_jobs_done, wp.average_rating FROM kaam_scores ks
     JOIN worker_profiles wp ON wp.user_id=ks.worker_id WHERE ks.worker_id=$1`, [req.params.id]
  );
  if (!r.rows[0]) return fail(res, 'NOT_FOUND', 'KaamScore not found', 404);
  const score = r.rows[0].kaam_score;
  const level = score>=800?'expert':score>=600?'trusted':score>=400?'rising':'beginner';
  return ok(res, { ...r.rows[0], level });
});

// GET /api/v1/users/me/training
const getTraining = asyncHandler(async (req, res) => {
  const r = await db.query(
    `SELECT tc.*, te.progress_pct, te.completed_at, te.enrolled_at
     FROM training_courses tc
     LEFT JOIN training_enrollments te ON te.course_id=tc.id AND te.worker_id=$1
     WHERE tc.is_active=true ORDER BY te.enrolled_at DESC NULLS LAST, tc.created_at DESC`,
    [req.user.userId]
  );
  return ok(res, r.rows);
});

// POST /api/v1/users/me/training/:courseId/enroll
const enrollTraining = asyncHandler(async (req, res) => {
  const r = await db.query(
    `INSERT INTO training_enrollments (worker_id, course_id) VALUES ($1,$2) ON CONFLICT (worker_id,course_id) DO UPDATE SET progress_pct=EXCLUDED.progress_pct RETURNING *`,
    [req.user.userId, req.params.courseId]
  );
  return created(res, r.rows[0]);
});

// PATCH /api/v1/users/me/training/:courseId/progress
const updateTrainingProgress = asyncHandler(async (req, res) => {
  const { progress } = req.body;
  const pct = Math.min(Math.max(parseInt(progress)||0, 0), 100);
  const completed = pct >= 100 ? 'NOW()' : 'NULL';
  const r = await db.query(
    `UPDATE training_enrollments SET progress_pct=$1, completed_at=${completed} WHERE worker_id=$2 AND course_id=$3 RETURNING *`,
    [pct, req.user.userId, req.params.courseId]
  );
  if (pct >= 100) {
    const course = await db.query('SELECT title FROM training_courses WHERE id=$1', [req.params.courseId]);
    await db.query(
      `INSERT INTO certificates (worker_id, skill_name, issued_by, is_verified) VALUES ($1,$2,'KaamSetu Training',true) ON CONFLICT DO NOTHING`,
      [req.user.userId, course.rows[0]?.title || 'Training']
    );
    await emit('training.completed', req.user.userId, { workerId: req.user.userId, courseName: course.rows[0]?.title });
  }
  return ok(res, r.rows[0]);
});

// GET /api/v1/users/me/certificates
const getCertificates = asyncHandler(async (req, res) => {
  const r = await db.query('SELECT * FROM certificates WHERE worker_id=$1 ORDER BY issued_at DESC', [req.user.userId]);
  return ok(res, r.rows);
});

// POST /api/v1/users/me/support
const createTicket = asyncHandler(async (req, res) => {
  const { subject, description, priority = 'normal' } = req.body;
  if (!subject || !description) return fail(res, 'VALIDATION_ERROR', 'subject and description required', 400);
  const r = await db.query(
    `INSERT INTO support_tickets (user_id, subject, description, priority) VALUES ($1,$2,$3,$4) RETURNING *`,
    [req.user.userId, subject.slice(0,200), description, priority]
  );
  return created(res, r.rows[0]);
});

module.exports = {
  getMe, updateMe, uploadPhoto, uploadWorkProof, getWorkerProfile, getLeaderboard,
  updateLocation, updateAvailability, addEmergencyContact, getEmergencyContacts, deleteEmergencyContact,
  createReferral, getReferrals, getNotifications, markNotificationsRead,
  getKaamScore, getTraining, enrollTraining, updateTrainingProgress, getCertificates, createTicket,
};
