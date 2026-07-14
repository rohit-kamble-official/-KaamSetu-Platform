'use strict';
const { Router } = require('express');
const { requireAuth } = require('@kaamsetu/shared-auth');
const { asyncHandler } = require('../middleware/error');
const { ok, fail } = require('../middleware/response');
const { Kafka }  = require('kafkajs');
const db    = require('../config/database');
const redis = require('../config/redis');

const kafka    = new Kafka({ clientId:'admin-service', brokers:[process.env.KAFKA_BROKER||'localhost:9092'] });
const producer = kafka.producer();
producer.connect().catch(()=>{});
const emit = async(topic,key,data) => { try { await producer.send({ topic, messages:[{key,value:JSON.stringify(data)}] }); } catch {} };

const r = Router();
r.use(requireAuth('admin','super_admin'));

// ── Dashboard Metrics
r.get('/metrics', asyncHandler(async(_,res) => {
  const cKey = 'admin:metrics';
  const cached = await redis.get(cKey);
  if (cached) return res.json(JSON.parse(cached));

  const [workers,employers,jobs,escrow,sos,fraud,todayW,todayJ,paySuccess,activeContracts] = await Promise.all([
    db.query(`SELECT COUNT(*) FROM users WHERE role='worker' AND is_active=true`),
    db.query(`SELECT COUNT(*) FROM users WHERE role='employer' AND is_active=true`),
    db.query(`SELECT COUNT(*) FROM jobs WHERE status='active'`),
    db.query(`SELECT COALESCE(SUM(amount),0) AS t FROM payments WHERE status='held_escrow'`),
    db.query(`SELECT COUNT(*) FROM sos_alerts WHERE status='active'`),
    db.query(`SELECT COUNT(*) FROM fraud_reports WHERE status IN ('flagged','investigating')`),
    db.query(`SELECT COUNT(*) FROM users WHERE role='worker' AND created_at::date=CURRENT_DATE`),
    db.query(`SELECT COUNT(*) FROM jobs WHERE created_at::date=CURRENT_DATE`),
    db.query(`SELECT ROUND(100.0*SUM(CASE WHEN status='released' THEN 1 ELSE 0 END)/NULLIF(COUNT(*),0),1) AS pct FROM payments WHERE created_at>NOW()-INTERVAL '30 days'`),
    db.query(`SELECT COUNT(*) FROM job_applications WHERE status='hired'`),
  ]);

  const data = {
    totalWorkers:     parseInt(workers.rows[0].count),
    totalEmployers:   parseInt(employers.rows[0].count),
    activeJobs:       parseInt(jobs.rows[0].count),
    escrowHeld:       parseInt(escrow.rows[0].t),
    activeSOS:        parseInt(sos.rows[0].count),
    fraudFlags:       parseInt(fraud.rows[0].count),
    todayWorkers:     parseInt(todayW.rows[0].count),
    todayJobs:        parseInt(todayJ.rows[0].count),
    paymentSuccessPct:parseFloat(paySuccess.rows[0].pct)||0,
    activeContracts:  parseInt(activeContracts.rows[0].count),
  };
  const resp = { success:true, data };
  await redis.setEx(cKey, 30, JSON.stringify(resp));
  return res.json(resp);
}));

// ── Analytics
r.get('/analytics/jobs-trend', asyncHandler(async(_,res) => {
  const r2 = await db.query(`SELECT TO_CHAR(created_at,'Dy') AS day, DATE(created_at) AS date, COUNT(*) AS jobs, ROUND(AVG(daily_wage)/100,0) AS avg_wage FROM jobs WHERE created_at>NOW()-INTERVAL '7 days' GROUP BY day,date ORDER BY date`);
  return ok(res, r2.rows);
}));
r.get('/analytics/payment-trend', asyncHandler(async(_,res) => {
  const r2 = await db.query(`SELECT TO_CHAR(created_at,'Dy') AS day, DATE(created_at) AS date, ROUND(SUM(amount)/100,0) AS amount, COUNT(*) AS count FROM payments WHERE created_at>NOW()-INTERVAL '7 days' AND status='released' GROUP BY day,date ORDER BY date`);
  return ok(res, r2.rows);
}));
r.get('/analytics/trades', asyncHandler(async(_,res) => {
  const r2 = await db.query(`SELECT trade_category AS name, COUNT(*) AS value FROM jobs WHERE created_at>NOW()-INTERVAL '30 days' GROUP BY trade_category ORDER BY value DESC`);
  return ok(res, r2.rows);
}));
r.get('/analytics/cities', asyncHandler(async(_,res) => {
  const r2 = await db.query(`SELECT location_city AS city, COUNT(DISTINCT employer_id) AS employers, COUNT(*) AS total_jobs, SUM(workers_filled) AS workers_hired, ROUND(AVG(daily_wage)/100,0) AS avg_wage FROM jobs WHERE location_city IS NOT NULL GROUP BY location_city ORDER BY total_jobs DESC LIMIT 20`);
  return ok(res, r2.rows);
}));
r.get('/analytics/kpi', asyncHandler(async(_,res) => {
  const r2 = await db.query(
    `SELECT COUNT(DISTINCT ja.worker_id) AS unique_workers_placed,
     ROUND(AVG(EXTRACT(EPOCH FROM (ja.updated_at - ja.applied_at))/3600),1) AS avg_placement_hours,
     (SELECT ROUND(AVG(rating),2) FROM reviews) AS platform_avg_rating,
     (SELECT COUNT(*) FROM training_enrollments WHERE completed_at IS NOT NULL) AS trainings_completed
     FROM job_applications ja WHERE ja.status='hired'`
  );
  return ok(res, r2.rows[0]);
}));

// ── Users
r.get('/workers', asyncHandler(async(req,res) => {
  const { search, kyc, city, trade, page='1', limit='20' } = req.query;
  const conds=['u.role=\'worker\'','u.is_active=true']; const vals=[]; let i=1;
  if (search) { conds.push(`(u.name ILIKE $${i} OR u.phone ILIKE $${i})`); vals.push(`%${search}%`); i++; }
  if (kyc)    { conds.push(`wp.kyc_status=$${i++}`); vals.push(kyc); }
  if (city)   { conds.push(`wp.location_city ILIKE $${i++}`); vals.push(`%${city}%`); }
  if (trade)  { conds.push(`wp.trade_category=$${i++}`); vals.push(trade); }
  const lim=Math.min(parseInt(limit)||20,100); const off=(parseInt(page)-1)*lim;
  vals.push(lim,off);
  const [rows,cnt] = await Promise.all([
    db.query(`SELECT u.id,u.name,u.phone,u.language,u.created_at,wp.kyc_status,wp.kaam_score,wp.trade_category,wp.location_city,wp.total_jobs_done,wp.average_rating,wp.availability_status FROM users u JOIN worker_profiles wp ON wp.user_id=u.id WHERE ${conds.join(' AND ')} ORDER BY u.created_at DESC LIMIT $${i} OFFSET $${i+1}`,vals),
    db.query(`SELECT COUNT(*) FROM users u JOIN worker_profiles wp ON wp.user_id=u.id WHERE ${conds.join(' AND ')}`,vals.slice(0,-2)),
  ]);
  return res.json({ success:true, data:rows.rows, meta:{ page:parseInt(page),limit:lim,total:parseInt(cnt.rows[0].count) } });
}));

r.get('/employers', asyncHandler(async(req,res) => {
  const { search, verified, page='1', limit='20' } = req.query;
  const conds=["u.role='employer'","u.is_active=true"]; const vals=[]; let i=1;
  if (search)   { conds.push(`(u.name ILIKE $${i} OR ep.company_name ILIKE $${i} OR u.phone ILIKE $${i})`); vals.push(`%${search}%`); i++; }
  if (verified) { conds.push(`ep.is_verified=$${i++}`); vals.push(verified==='true'); }
  const lim=Math.min(parseInt(limit)||20,100); const off=(parseInt(page)-1)*lim;
  vals.push(lim,off);
  const r2 = await db.query(`SELECT u.id,u.name,u.phone,u.created_at,ep.company_name,ep.business_type,ep.is_verified,ep.total_jobs_posted,ep.average_rating,ep.escrow_balance FROM users u JOIN employer_profiles ep ON ep.user_id=u.id WHERE ${conds.join(' AND ')} ORDER BY ep.total_jobs_posted DESC LIMIT $${i} OFFSET $${i+1}`,vals);
  return ok(res, r2.rows);
}));

r.patch('/users/:id/ban', asyncHandler(async(req,res) => {
  const { reason } = req.body;
  await db.query('UPDATE users SET is_active=false WHERE id=$1',[req.params.id]);
  await redis.del(`user:${req.params.id}`);
  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'USER_BANNED',$2)`,[req.user.userId,JSON.stringify({ bannedId:req.params.id, reason })]);
  return ok(res, { banned:true });
}));

r.patch('/users/:id/unban', asyncHandler(async(req,res) => {
  await db.query('UPDATE users SET is_active=true WHERE id=$1',[req.params.id]);
  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'USER_UNBANNED',$2)`,[req.user.userId,JSON.stringify({ unbannedId:req.params.id })]);
  return ok(res, { unbanned:true });
}));

r.patch('/employers/:id/verify', asyncHandler(async(req,res) => {
  await db.query('UPDATE employer_profiles SET is_verified=true WHERE user_id=$1',[req.params.id]);
  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'EMPLOYER_VERIFIED',$2)`,[req.user.userId,JSON.stringify({ employerId:req.params.id })]);
  return ok(res, { verified:true });
}));

// ── Jobs
r.get('/jobs', asyncHandler(async(req,res) => {
  const { status,city,trade,page='1',limit='20' } = req.query;
  const conds=['1=1']; const vals=[]; let i=1;
  if (status) { conds.push(`j.status=$${i++}`); vals.push(status); }
  if (city)   { conds.push(`j.location_city ILIKE $${i++}`); vals.push(`%${city}%`); }
  if (trade)  { conds.push(`j.trade_category=$${i++}`); vals.push(trade); }
  const lim=Math.min(parseInt(limit)||20,100); const off=(parseInt(page)-1)*lim;
  vals.push(lim,off);
  const r2 = await db.query(`SELECT j.*,ep.company_name AS employer_name,(SELECT COUNT(*) FROM job_applications ja WHERE ja.job_id=j.id) AS applicant_count FROM jobs j JOIN employer_profiles ep ON ep.user_id=j.employer_id WHERE ${conds.join(' AND ')} ORDER BY j.created_at DESC LIMIT $${i} OFFSET $${i+1}`,vals);
  return ok(res, r2.rows);
}));

r.delete('/jobs/:id', asyncHandler(async(req,res) => {
  await db.query(`UPDATE jobs SET status='cancelled' WHERE id=$1`,[req.params.id]);
  await redis.del(`job:${req.params.id}`);
  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'JOB_CANCELLED',$2)`,[req.user.userId,JSON.stringify({ jobId:req.params.id })]);
  return ok(res, { cancelled:true });
}));

// ── Payments
r.get('/payments', asyncHandler(async(_,res) => {
  const [rows,stats] = await Promise.all([
    db.query(`SELECT p.*,j.title AS job_title,ep.company_name FROM payments p JOIN jobs j ON j.id=p.job_id JOIN employer_profiles ep ON ep.user_id=p.employer_id ORDER BY p.created_at DESC LIMIT 100`),
    db.query(`SELECT SUM(CASE WHEN status='held_escrow' THEN amount ELSE 0 END) AS escrow_held, SUM(CASE WHEN status='released' THEN amount ELSE 0 END) AS total_released, ROUND(100.0*COUNT(CASE WHEN status='released' THEN 1 END)/NULLIF(COUNT(*),0),1) AS success_rate FROM payments`),
  ]);
  return ok(res, { payments:rows.rows, stats:stats.rows[0] });
}));

r.post('/payments/:id/force-release', asyncHandler(async(req,res) => {
  const { reason } = req.body;
  await db.query(`UPDATE payments SET status='released',released_at=NOW() WHERE id=$1`,[req.params.id]);
  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'PAYMENT_FORCE_RELEASED',$2)`,[req.user.userId,JSON.stringify({ paymentId:req.params.id, reason })]);
  await emit('payment.released', req.params.id, { paymentId:req.params.id, forced:true });
  return ok(res, { released:true });
}));

// ── SOS
r.get('/sos', asyncHandler(async(req,res) => {
  const { status='active' } = req.query;
  const r2 = await db.query(`SELECT sa.*,u.name AS user_name,u.phone FROM sos_alerts sa JOIN users u ON u.id=sa.user_id WHERE sa.status=$1 ORDER BY sa.created_at DESC LIMIT 50`,[status]);
  return ok(res, r2.rows);
}));

r.patch('/sos/:id/resolve', asyncHandler(async(req,res) => {
  await db.query(`UPDATE sos_alerts SET status='resolved',resolved_at=NOW(),resolved_by=$1 WHERE id=$2`,[req.user.userId,req.params.id]);
  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'SOS_RESOLVED',$2)`,[req.user.userId,JSON.stringify({ alertId:req.params.id })]);
  return ok(res, { resolved:true });
}));

// ── Fraud
r.get('/fraud', asyncHandler(async(_,res) => {
  const r2 = await db.query(`SELECT fr.*,u.name,u.phone,u.role FROM fraud_reports fr JOIN users u ON u.id=fr.user_id WHERE fr.status IN ('flagged','investigating') ORDER BY fr.fraud_score DESC,fr.created_at DESC LIMIT 50`);
  return ok(res, r2.rows);
}));

r.patch('/fraud/:userId/ban', asyncHandler(async(req,res) => {
  await db.query('UPDATE users SET is_active=false WHERE id=$1',[req.params.userId]);
  await db.query(`UPDATE fraud_reports SET status='banned' WHERE user_id=$1`,[req.params.userId]);
  await redis.del(`user:${req.params.userId}`);
  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'USER_BANNED_FRAUD',$2)`,[req.user.userId,JSON.stringify({ bannedId:req.params.userId })]);
  return ok(res, { banned:true });
}));

r.patch('/fraud/:userId/clear', asyncHandler(async(req,res) => {
  await db.query(`UPDATE fraud_reports SET status='cleared',reviewed_by=$1 WHERE user_id=$2`,[req.user.userId,req.params.userId]);
  return ok(res, { cleared:true });
}));

// ── KYC Review
r.get('/kyc/pending', asyncHandler(async(_,res) => {
  const r2 = await db.query(`SELECT u.id,u.name,u.phone,wp.aadhaar_verified,wp.face_verified,wp.bank_verified,wp.kyc_status,u.created_at FROM users u JOIN worker_profiles wp ON wp.user_id=u.id WHERE wp.kyc_status NOT IN ('complete','none') AND u.is_active=true ORDER BY u.created_at DESC LIMIT 50`);
  return ok(res, r2.rows);
}));

// ── Disputes
r.get('/disputes', asyncHandler(async(_,res) => {
  const r2 = await db.query(`SELECT d.*,j.title AS job_title,u1.name AS raised_by_name,u2.name AS against_name FROM disputes d JOIN jobs j ON j.id=d.job_id JOIN users u1 ON u1.id=d.raised_by JOIN users u2 ON u2.id=d.against_id WHERE d.status IN ('open','under_review') ORDER BY d.created_at DESC`);
  return ok(res, r2.rows);
}));

r.patch('/disputes/:id/resolve', asyncHandler(async(req,res) => {
  const { resolution, favorOf } = req.body;
  await db.query(`UPDATE disputes SET status='resolved',resolution=$1,resolved_by=$2,resolved_at=NOW() WHERE id=$3`,[resolution,req.user.userId,req.params.id]);
  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'DISPUTE_RESOLVED',$2)`,[req.user.userId,JSON.stringify({ disputeId:req.params.id, favorOf, resolution })]);
  return ok(res, { resolved:true });
}));

// ── Support Tickets
r.get('/support', asyncHandler(async(_,res) => {
  const r2 = await db.query(`SELECT st.*,u.name,u.phone FROM support_tickets st JOIN users u ON u.id=st.user_id WHERE st.status='open' ORDER BY st.priority DESC,st.created_at ASC LIMIT 50`);
  return ok(res, r2.rows);
}));

r.patch('/support/:id', asyncHandler(async(req,res) => {
  const { status, assignedTo } = req.body;
  const sets=[`status=$1`]; const vals=[status,req.params.id]; let i=3;
  if (assignedTo) { sets.push(`assigned_to=$${i++}`); vals.splice(1,0,assignedTo); }
  if (status==='resolved') { sets.push(`resolved_at=NOW()`); }
  await db.query(`UPDATE support_tickets SET ${sets.join(',')} WHERE id=$2`,vals);
  return ok(res, { updated:true });
}));

// ── Bulk Notifications
r.post('/notifications/bulk', asyncHandler(async(req,res) => {
  const { target, title, body, language } = req.body;
  if (!target||!title||!body) return fail(res,'VALIDATION_ERROR','target, title, body required',400);
  let query = `SELECT id FROM users WHERE is_active=true`;
  const vals=[];
  if (target==='all_workers')   query += ` AND role='worker'`;
  if (target==='all_employers') query += ` AND role='employer'`;
  if (target.startsWith('city:')) {
    const city = target.replace('city:','');
    query = `SELECT u.id FROM users u JOIN worker_profiles wp ON wp.user_id=u.id WHERE u.is_active=true AND wp.location_city ILIKE $1`;
    vals.push(`%${city}%`);
  }
  const users = await db.query(query, vals);
  for (let i=0; i<users.rows.length; i+=200) {
    const batch = users.rows.slice(i,i+200);
    await emit('notification.realtime', 'bulk', { userIds: batch.map(u=>u.id), type:'admin_broadcast', vars:{ body }, title });
  }
  await db.query(`INSERT INTO audit_logs (user_id,action,metadata) VALUES ($1,'BULK_NOTIFICATION',$2)`,[req.user.userId,JSON.stringify({ target, userCount:users.rows.length })]);
  return ok(res, { sent: users.rows.length });
}));

// ── Audit Logs
r.get('/audit-logs', asyncHandler(async(req,res) => {
  const { action, userId, limit='100' } = req.query;
  const conds=['1=1']; const vals=[]; let i=1;
  if (action) { conds.push(`al.action=$${i++}`); vals.push(action); }
  if (userId) { conds.push(`al.user_id=$${i++}`); vals.push(userId); }
  vals.push(Math.min(parseInt(limit)||100,500));
  const r2 = await db.query(`SELECT al.*,u.name AS admin_name FROM audit_logs al LEFT JOIN users u ON u.id=al.user_id WHERE ${conds.join(' AND ')} ORDER BY al.created_at DESC LIMIT $${i}`,vals);
  return ok(res, r2.rows);
}));

// ── Platform Settings (read-only config)
r.get('/settings', (_,res) => ok(res, {
  platformCommission:  8,
  minWithdrawalPaise:  10000,
  referralBonusPaise:  20000,
  kaamScoreWeights:    { attendance:30, rating:30, punctuality:20, completion:20 },
  supportedCities:     ['Nagpur','Mumbai','Pune','Delhi','Hyderabad','Chennai','Bangalore','Kolkata','Ahmedabad','Jaipur'],
  supportedLanguages:  ['hi','mr','en','ta','te','bn','kn','gu','pa'],
  tradeCategories:     ['electrician','plumber','painter','driver','welder','carpenter','mason','cleaner','delivery','labour','security_guard','cook','gardener','other'],
}));

module.exports = r;
