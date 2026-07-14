'use strict';
const { Kafka }  = require('kafkajs');
const db    = require('../config/database');
const redis = require('../config/redis');
const logger= require('../config/logger');
const { ok, fail, created, paginated } = require('../middleware/response');
const { asyncHandler } = require('../middleware/error');
const { z } = require('zod');

const kafka    = new Kafka({ clientId:'job-service', brokers:[process.env.KAFKA_BROKER||'localhost:9092'] });
const producer = kafka.producer();
producer.connect().catch(e => logger.warn(e,'Kafka not available'));
const emit = async (topic, key, data) => { try { await producer.send({ topic, messages:[{key,value:JSON.stringify(data)}] }); } catch {} };

const CreateSchema = z.object({
  title:           z.string().min(3).max(100),
  description:     z.string().min(10).max(1000),
  tradeCategory:   z.enum(['electrician','plumber','painter','driver','welder','carpenter','mason','cleaner','delivery','labour','security_guard','cook','gardener','other']),
  skills:          z.array(z.string()).min(1).max(10),
  dailyWage:       z.number().int().min(20000).max(10000000),
  durationDays:    z.number().int().min(1).max(365),
  workersNeeded:   z.number().int().min(1).max(500),
  startDate:       z.coerce.date(),
  workStartTime:   z.string().regex(/^\d{2}:\d{2}$/),
  workEndTime:     z.string().regex(/^\d{2}:\d{2}$/),
  locationLat:     z.number().min(6).max(37),
  locationLng:     z.number().min(68).max(98),
  locationAddress: z.string().min(5),
  locationCity:    z.string().min(2),
  isUrgent:        z.boolean().default(false),
  isWomenSafe:     z.boolean().default(false),
});

// POST /api/v1/jobs
const createJob = asyncHandler(async (req, res) => {
  const parsed = CreateSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 'VALIDATION_ERROR', parsed.error.errors[0].message, 400);
  const d = parsed.data;
  const end = new Date(d.startDate); end.setDate(end.getDate() + d.durationDays);
  const escrow = d.dailyWage * d.durationDays * d.workersNeeded;

  const r = await db.query(
    `INSERT INTO jobs (employer_id,title,description,trade_category,skills,daily_wage,duration_days,workers_needed,start_date,end_date,work_start_time,work_end_time,location,location_address,location_city,is_urgent,is_women_safe,total_escrow_amount)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,ST_SetSRID(ST_MakePoint($13,$14),4326),$15,$16,$17,$18,$19) RETURNING *`,
    [req.user.userId, d.title, d.description, d.tradeCategory, d.skills, d.dailyWage, d.durationDays, d.workersNeeded,
     d.startDate, end, d.workStartTime, d.workEndTime, d.locationLng, d.locationLat,
     d.locationAddress, d.locationCity, d.isUrgent, d.isWomenSafe, escrow]
  );
  await db.query('UPDATE employer_profiles SET total_jobs_posted=total_jobs_posted+1 WHERE user_id=$1', [req.user.userId]);
  const job = r.rows[0];
  await redis.del(`nearby:${d.locationCity}:*`);
  await emit('job.created', job.id, { jobId: job.id, employerId: req.user.userId, tradeCategory: d.tradeCategory, locationLat: d.locationLat, locationLng: d.locationLng, radiusKm: 15 });
  return created(res, job);
});

// GET /api/v1/jobs/nearby
const getNearby = asyncHandler(async (req, res) => {
  const { lat, lng, radiusKm='10', tradeCategory, minWage, maxWage, isUrgent, isWomenSafe, page='1', limit='20' } = req.query;
  if (!lat || !lng) return fail(res, 'MISSING_LOCATION', 'lat and lng are required', 400);

  const cKey = `nearby:${parseFloat(lat).toFixed(2)},${parseFloat(lng).toFixed(2)}:${radiusKm}:${tradeCategory||'all'}:${page}`;
  const cached = await redis.get(cKey);
  if (cached) return res.json(JSON.parse(cached));

  const conds = [`j.status='active'`, `j.workers_filled < j.workers_needed`, `j.start_date >= CURRENT_DATE`,
    `ST_DWithin(j.location::geography, ST_MakePoint($2,$1)::geography, $3)`];
  const vals = [parseFloat(lat), parseFloat(lng), parseFloat(radiusKm)*1000];
  let i = 4;
  if (tradeCategory) { conds.push(`j.trade_category=$${i++}`); vals.push(tradeCategory); }
  if (minWage)       { conds.push(`j.daily_wage>=$${i++}`);    vals.push(parseInt(minWage)); }
  if (maxWage)       { conds.push(`j.daily_wage<=$${i++}`);    vals.push(parseInt(maxWage)); }
  if (isUrgent==='true')     conds.push(`j.is_urgent=true`);
  if (isWomenSafe==='true')  conds.push(`j.is_women_safe=true`);
  const lim = Math.min(parseInt(limit)||20, 50);
  const off = (parseInt(page)-1)*lim;
  vals.push(lim, off);

  const [jobs, cnt] = await Promise.all([
    db.query(
      `SELECT j.id,j.title,j.trade_category,j.daily_wage,j.duration_days,j.workers_needed,j.workers_filled,
       j.start_date,j.work_start_time,j.work_end_time,j.location_address,j.location_city,j.is_urgent,j.is_women_safe,j.status,j.created_at,
       ST_Distance(j.location::geography, ST_MakePoint($2,$1)::geography)/1000 AS distance_km,
       ep.company_name AS employer_name, ep.average_rating AS employer_rating, ep.is_verified AS employer_verified
       FROM jobs j JOIN employer_profiles ep ON ep.user_id=j.employer_id
       WHERE ${conds.join(' AND ')} ORDER BY j.is_urgent DESC, distance_km ASC, j.daily_wage DESC LIMIT $${i} OFFSET $${i+1}`, vals
    ),
    db.query(`SELECT COUNT(*) FROM jobs j WHERE ${conds.join(' AND ')}`, vals.slice(0,-2)),
  ]);
  const resp = { success:true, data: jobs.rows, meta: { page:parseInt(page), limit:lim, total: parseInt(cnt.rows[0].count) } };
  await redis.setEx(cKey, 45, JSON.stringify(resp));
  return res.json(resp);
});

// GET /api/v1/jobs/my-postings  (employer)
const getMyPostings = asyncHandler(async (req, res) => {
  const { status, page='1', limit='20' } = req.query;
  const conds = ['j.employer_id=$1']; const vals = [req.user.userId]; let i = 2;
  if (status) { conds.push(`j.status=$${i++}`); vals.push(status); }
  const lim = Math.min(parseInt(limit)||20,50); const off=(parseInt(page)-1)*lim;
  vals.push(lim,off);
  const r = await db.query(
    `SELECT j.*, (SELECT COUNT(*) FROM job_applications ja WHERE ja.job_id=j.id) AS applicant_count,
     (SELECT COUNT(*) FROM job_applications ja WHERE ja.job_id=j.id AND ja.status='hired') AS hired_count
     FROM jobs j WHERE ${conds.join(' AND ')} ORDER BY j.created_at DESC LIMIT $${i} OFFSET $${i+1}`, vals
  );
  return ok(res, r.rows);
});

// GET /api/v1/jobs/my-applications  (worker)
const getMyApplications = asyncHandler(async (req, res) => {
  const r = await db.query(
    `SELECT ja.*, j.title, j.trade_category, j.daily_wage, j.start_date, j.location_city, j.status AS job_status,
     ep.company_name AS employer_name
     FROM job_applications ja JOIN jobs j ON j.id=ja.job_id JOIN employer_profiles ep ON ep.user_id=j.employer_id
     WHERE ja.worker_id=$1 ORDER BY ja.applied_at DESC`, [req.user.userId]
  );
  return ok(res, r.rows);
});

// GET /api/v1/jobs/saved
const getSavedJobs = asyncHandler(async (req, res) => {
  const key = `saved_jobs:${req.user.userId}`;
  const saved = await redis.lRange(key, 0, -1);
  if (!saved.length) return ok(res, []);
  const r = await db.query(
    `SELECT j.*, ep.company_name, ep.average_rating AS employer_rating FROM jobs j
     JOIN employer_profiles ep ON ep.user_id=j.employer_id WHERE j.id=ANY($1)`, [saved]
  );
  return ok(res, r.rows);
});

// POST /api/v1/jobs/:id/save
const saveJob = asyncHandler(async (req, res) => {
  const key = `saved_jobs:${req.user.userId}`;
  await redis.lPush(key, req.params.id);
  await redis.lTrim(key, 0, 49); // max 50 saved
  await redis.expire(key, 90*24*3600);
  return ok(res, { saved: true });
});

// GET /api/v1/jobs/:id
const getJob = asyncHandler(async (req, res) => {
  const cKey = `job:${req.params.id}`;
  const cached = await redis.get(cKey);
  if (cached) {
    await db.query('UPDATE jobs SET view_count=view_count+1 WHERE id=$1', [req.params.id]);
    return res.json(JSON.parse(cached));
  }
  const r = await db.query(
    `SELECT j.*, ep.company_name, ep.average_rating AS employer_rating, ep.is_verified AS employer_verified,
     u.name AS employer_user_name,
     (SELECT COUNT(*) FROM job_applications ja WHERE ja.job_id=j.id) AS application_count,
     (SELECT json_agg(rv ORDER BY rv.created_at DESC) FROM (SELECT * FROM reviews WHERE reviewee_id=j.employer_id LIMIT 5) rv) AS employer_reviews
     FROM jobs j JOIN employer_profiles ep ON ep.user_id=j.employer_id JOIN users u ON u.id=j.employer_id
     WHERE j.id=$1`, [req.params.id]
  );
  if (!r.rows[0]) return fail(res, 'NOT_FOUND', 'Job not found', 404);
  await db.query('UPDATE jobs SET view_count=view_count+1 WHERE id=$1', [req.params.id]);
  const resp = { success:true, data: r.rows[0] };
  await redis.setEx(cKey, 300, JSON.stringify(resp));
  return res.json(resp);
});

// PATCH /api/v1/jobs/:id  (employer only, own job)
const updateJob = asyncHandler(async (req, res) => {
  const own = await db.query('SELECT id FROM jobs WHERE id=$1 AND employer_id=$2', [req.params.id, req.user.userId]);
  if (!own.rows[0]) return fail(res, 'FORBIDDEN', 'Not your job', 403);
  const allowed = ['title','description','work_start_time','work_end_time','is_urgent','is_women_safe','status'];
  const sets=[]; const vals=[]; let i=1;
  for(const [k,v] of Object.entries(req.body)) if(allowed.includes(k)) { sets.push(`${k}=$${i++}`); vals.push(v); }
  if(!sets.length) return fail(res,'NO_CHANGES','Nothing to update',400);
  vals.push(req.params.id);
  await db.query(`UPDATE jobs SET ${sets.join(',')} WHERE id=$${i}`, vals);
  await redis.del(`job:${req.params.id}`);
  return ok(res, { updated: true });
});

// POST /api/v1/jobs/:id/apply
const applyJob = asyncHandler(async (req, res) => {
  const { id: jobId } = req.params;
  const workerId = req.user.userId;
  const job = (await db.query(`SELECT * FROM jobs WHERE id=$1 AND status='active'`, [jobId])).rows[0];
  if (!job) return fail(res,'JOB_NOT_FOUND','Job not found or not active',404);
  if (job.workers_filled >= job.workers_needed) return fail(res,'JOB_FULL','No vacancies remaining',409);
  try {
    const r = await db.query(`INSERT INTO job_applications (job_id,worker_id) VALUES ($1,$2) RETURNING *`, [jobId, workerId]);
    await emit('job.applied', jobId, { jobId, workerId, employerId: job.employer_id, applicationId: r.rows[0].id });
    return created(res, r.rows[0]);
  } catch { return fail(res,'ALREADY_APPLIED','Already applied to this job',409); }
});

// DELETE /api/v1/jobs/:id/apply  (withdraw)
const withdrawApplication = asyncHandler(async (req, res) => {
  const r = await db.query(
    `UPDATE job_applications SET status='withdrawn' WHERE job_id=$1 AND worker_id=$2 AND status='applied' RETURNING id`,
    [req.params.id, req.user.userId]
  );
  if (!r.rows[0]) return fail(res,'NOT_FOUND','Application not found or already processed',404);
  return ok(res, { withdrawn: true });
});

// PATCH /api/v1/jobs/:id/applications/:appId  (employer hires/rejects)
const updateApplication = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['hired','rejected','shortlisted'].includes(status)) return fail(res,'INVALID_STATUS','Status must be hired/rejected/shortlisted',400);
  const own = await db.query('SELECT employer_id FROM jobs WHERE id=$1 AND employer_id=$2', [req.params.id, req.user.userId]);
  if (!own.rows[0]) return fail(res,'FORBIDDEN','Not your job',403);
  const r = await db.query(
    `UPDATE job_applications SET status=$1, updated_at=NOW() WHERE id=$2 AND job_id=$3 RETURNING *`,
    [status, req.params.appId, req.params.id]
  );
  if (!r.rows[0]) return fail(res,'NOT_FOUND','Application not found',404);
  if (status==='hired') await db.query(`UPDATE jobs SET workers_filled=workers_filled+1 WHERE id=$1`, [req.params.id]);
  await emit('application.status_updated', req.params.appId, { ...r.rows[0], newStatus: status });
  return ok(res, r.rows[0]);
});

// GET /api/v1/jobs/:id/applications  (employer)
const getApplications = asyncHandler(async (req, res) => {
  const own = await db.query('SELECT id FROM jobs WHERE id=$1 AND employer_id=$2', [req.params.id, req.user.userId]);
  if (!own.rows[0]) return fail(res,'FORBIDDEN','Not your job',403);
  const r = await db.query(
    `SELECT ja.*, u.name, u.phone, wp.trade_category, wp.kaam_score, wp.experience_years, wp.average_rating,
     wp.profile_photo_url, wp.aadhaar_verified, wp.location_city
     FROM job_applications ja JOIN users u ON u.id=ja.worker_id JOIN worker_profiles wp ON wp.user_id=ja.worker_id
     WHERE ja.job_id=$1 ORDER BY ja.ai_match_score DESC, ja.applied_at ASC`, [req.params.id]
  );
  return ok(res, r.rows);
});

// POST /api/v1/jobs/:id/checkin
const checkIn = asyncHandler(async (req, res) => {
  const { lat, lng } = req.body;
  if (!lat||!lng) return fail(res,'MISSING_LOCATION','lat and lng required',400);
  const hired = await db.query(`SELECT 1 FROM job_applications WHERE job_id=$1 AND worker_id=$2 AND status='hired'`, [req.params.id, req.user.userId]);
  if (!hired.rows[0]) return fail(res,'NOT_HIRED','You are not hired for this job',403);
  const dist = await db.query(`SELECT ST_Distance(location::geography, ST_MakePoint($1,$2)::geography) AS d FROM jobs WHERE id=$3`, [lng,lat,req.params.id]);
  if (dist.rows[0]?.d > 500) return fail(res,'TOO_FAR',`You are ${Math.round(dist.rows[0].d)}m away. Must be within 500m.`,400);
  await db.query(
    `INSERT INTO attendance (job_id,worker_id,check_in_time,check_in_lat,check_in_lng)
     VALUES ($1,$2,NOW(),$3,$4)
     ON CONFLICT (job_id,worker_id,date) DO UPDATE SET check_in_time=NOW(), check_in_lat=$3, check_in_lng=$4`,
    [req.params.id, req.user.userId, lat, lng]
  );
  await db.query(`INSERT INTO gps_logs (worker_id,job_id,lat,lng) VALUES ($1,$2,$3,$4)`, [req.user.userId,req.params.id,lat,lng]);
  await emit('worker.checkin', req.params.id, { jobId:req.params.id, workerId:req.user.userId, lat, lng, time:new Date() });
  return ok(res, { checkedIn: true, time: new Date() });
});

// POST /api/v1/jobs/:id/checkout
const checkOut = asyncHandler(async (req, res) => {
  const { lat, lng } = req.body;
  const now = new Date();
  const r = await db.query(
    `UPDATE attendance SET check_out_time=$1, check_out_lat=$2, check_out_lng=$3,
     hours_worked=EXTRACT(EPOCH FROM ($1-check_in_time))/3600
     WHERE job_id=$4 AND worker_id=$5 AND date=CURRENT_DATE AND check_out_time IS NULL RETURNING *`,
    [now, lat||null, lng||null, req.params.id, req.user.userId]
  );
  if (!r.rows[0]) return fail(res,'NO_CHECKIN','No active check-in found for today',400);
  await emit('worker.checkout', req.params.id, { jobId:req.params.id, workerId:req.user.userId, hoursWorked:r.rows[0].hours_worked });
  return ok(res, { checkedOut: true, hoursWorked: r.rows[0].hours_worked });
});

// POST /api/v1/jobs/:id/dispute
const raiseDispute = asyncHandler(async (req, res) => {
  const { reason, description } = req.body;
  if (!reason) return fail(res,'VALIDATION_ERROR','reason required',400);
  const job = await db.query('SELECT employer_id FROM jobs WHERE id=$1', [req.params.id]);
  if (!job.rows[0]) return fail(res,'NOT_FOUND','Job not found',404);
  const againstId = req.user.role==='worker' ? job.rows[0].employer_id : req.params.workerId;
  const r = await db.query(
    `INSERT INTO disputes (job_id,raised_by,against_id,reason,description) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [req.params.id, req.user.userId, againstId, reason, description||null]
  );
  await db.query(`UPDATE jobs SET status='disputed' WHERE id=$1 AND status='active'`, [req.params.id]);
  return created(res, r.rows[0]);
});

// GET /api/v1/jobs/:id/attendance  (employer)
const getAttendance = asyncHandler(async (req, res) => {
  const own = await db.query('SELECT id FROM jobs WHERE id=$1 AND employer_id=$2', [req.params.id, req.user.userId]);
  if (!own.rows[0]) return fail(res,'FORBIDDEN','Not your job',403);
  const r = await db.query(
    `SELECT a.*, u.name AS worker_name, u.phone FROM attendance a JOIN users u ON u.id=a.worker_id
     WHERE a.job_id=$1 ORDER BY a.date DESC, u.name`, [req.params.id]
  );
  return ok(res, r.rows);
});

module.exports = { createJob, getNearby, getMyPostings, getMyApplications, getSavedJobs, saveJob, getJob, updateJob, applyJob, withdrawApplication, updateApplication, getApplications, checkIn, checkOut, raiseDispute, getAttendance };
