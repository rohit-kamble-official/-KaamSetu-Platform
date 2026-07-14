'use strict';
const { Router } = require('express');
const { requireAuth } = require('@kaamsetu/shared-auth');
const { asyncHandler } = require('../middleware/error');
const { ok, fail } = require('../middleware/response');
const db    = require('../config/database');
const redis = require('../config/redis');
const { runMatching } = require('../services/matchConsumer');
const r = Router();

r.post('/:jobId/run', requireAuth('employer','admin','super_admin'), asyncHandler(async (req,res) => {
  const { jobId } = req.params;
  const { radiusKm = 15 } = req.body;
  if (req.user.role === 'employer') {
    const own = await db.query('SELECT id FROM jobs WHERE id=$1 AND employer_id=$2',[jobId,req.user.userId]);
    if (!own.rows[0]) return fail(res,'FORBIDDEN','Not your job',403);
  }
  runMatching(jobId, radiusKm).catch(()=>{});
  return ok(res, { message:'AI matching started', jobId });
}));

r.get('/:jobId/results', requireAuth('employer','admin','super_admin'), asyncHandler(async (req,res) => {
  const cKey = `match:${req.params.jobId}:results`;
  const cached = await redis.get(cKey);
  if (cached) return res.json(JSON.parse(cached));
  const r2 = await db.query(
    `SELECT ja.worker_id, ja.ai_match_score, ja.status, u.name, wp.trade_category, wp.kaam_score,
     wp.experience_years, wp.average_rating, wp.daily_rate_min, wp.daily_rate_max,
     wp.location_city, wp.aadhaar_verified, wp.face_verified, wp.profile_photo_url,
     ST_Distance(j.location::geography, wp.last_location::geography)/1000 AS distance_km
     FROM job_applications ja JOIN users u ON u.id=ja.worker_id
     JOIN worker_profiles wp ON wp.user_id=ja.worker_id
     JOIN jobs j ON j.id=ja.job_id
     WHERE ja.job_id=$1 ORDER BY ja.ai_match_score DESC`, [req.params.jobId]
  );
  const resp = { success:true, data: r2.rows };
  await redis.setEx(cKey, 120, JSON.stringify(resp));
  return res.json(resp);
}));

r.get('/:jobId/my-score', requireAuth('worker'), asyncHandler(async (req,res) => {
  const r2 = await db.query('SELECT ai_match_score,status FROM job_applications WHERE job_id=$1 AND worker_id=$2',[req.params.jobId,req.user.userId]);
  return ok(res, { score: r2.rows[0]?.ai_match_score ?? null, status: r2.rows[0]?.status ?? null });
}));

r.get('/forecast/:city/:trade', requireAuth(), asyncHandler(async (req,res) => {
  const axios = require('axios');
  try {
    const r2 = await axios.get(`${process.env.AI_SERVICE_URL||'http://localhost:8001'}/forecast/demand/${encodeURIComponent(req.params.city)}/${encodeURIComponent(req.params.trade)}`,{ timeout:10000 });
    return res.json(r2.data);
  } catch {
    // Fallback: historical data from DB
    const r2 = await db.query(
      `SELECT DATE_TRUNC('week',created_at) AS week, COUNT(*) AS job_count, AVG(daily_wage)/100 AS avg_wage
       FROM jobs WHERE location_city ILIKE $1 AND trade_category=$2 AND created_at > NOW()-INTERVAL '90 days'
       GROUP BY 1 ORDER BY 1`, [`%${req.params.city}%`, req.params.trade]
    );
    return ok(res, { city:req.params.city, trade:req.params.trade, historical:r2.rows, forecast:null });
  }
}));

module.exports = r;
