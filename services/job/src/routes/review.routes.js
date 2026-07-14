'use strict';
const { Router } = require('express');
const { requireAuth } = require('@kaamsetu/shared-auth');
const db = require('../config/database');
const { ok, fail, created } = require('../middleware/response');
const { asyncHandler } = require('../middleware/error');
const r = Router();

r.post('/', requireAuth('employer'), asyncHandler(async (req, res) => {
  const { jobId, workerId, rating, comment } = req.body;
  if (!jobId||!workerId||!rating) return fail(res,'VALIDATION_ERROR','jobId, workerId, rating required',400);
  if (rating<1||rating>5) return fail(res,'INVALID_RATING','Rating must be 1-5',400);
  const own = await db.query('SELECT id FROM jobs WHERE id=$1 AND employer_id=$2', [jobId, req.user.userId]);
  if (!own.rows[0]) return fail(res,'FORBIDDEN','Not your job',403);
  const r2 = await db.query(
    `INSERT INTO reviews (job_id,reviewer_id,reviewee_id,rating,comment) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (job_id,reviewer_id,reviewee_id) DO UPDATE SET rating=$4,comment=$5 RETURNING *`,
    [jobId, req.user.userId, workerId, rating, comment||null]
  );
  // Update worker average
  await db.query(`UPDATE worker_profiles SET average_rating=(SELECT AVG(rating) FROM reviews WHERE reviewee_id=$1) WHERE user_id=$1`, [workerId]);
  return created(res, r2.rows[0]);
}));

r.get('/worker/:workerId', requireAuth(), asyncHandler(async (req, res) => {
  const r2 = await db.query(
    `SELECT rv.*, u.name AS reviewer_name, j.title AS job_title FROM reviews rv JOIN users u ON u.id=rv.reviewer_id JOIN jobs j ON j.id=rv.job_id WHERE rv.reviewee_id=$1 ORDER BY rv.created_at DESC LIMIT 20`,
    [req.params.workerId]
  );
  return ok(res, r2.rows);
}));

module.exports = r;
