'use strict';
const crypto   = require('crypto');
const Razorpay = require('razorpay');
const { Kafka }  = require('kafkajs');
const db    = require('../config/database');
const redis = require('../config/redis');
const logger= require('../config/logger');
const { ok, fail, created } = require('../middleware/response');
const { asyncHandler }     = require('../middleware/error');

const rz = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID||'rzp_test_x', key_secret: process.env.RAZORPAY_KEY_SECRET||'secret' });
const COMMISSION = 0.08;
const kafka = new Kafka({ clientId:'payment-service', brokers:[process.env.KAFKA_BROKER||'localhost:9092'] });
const producer = kafka.producer();
producer.connect().catch(e=>logger.warn(e,'Kafka not available'));
const emit = async (topic,key,data) => { try { await producer.send({ topic, messages:[{key,value:JSON.stringify(data)}] }); } catch {} };

// POST /api/v1/payments/escrow/create
const createEscrow = asyncHandler(async (req,res) => {
  const { jobId } = req.body;
  if (!jobId) return fail(res,'VALIDATION_ERROR','jobId required',400);
  const jobR = await db.query('SELECT * FROM jobs WHERE id=$1 AND employer_id=$2', [jobId, req.user.userId]);
  const job = jobR.rows[0];
  if (!job) return fail(res,'NOT_FOUND','Job not found or not yours',404);
  const existing = await db.query(`SELECT id FROM payments WHERE job_id=$1 AND status NOT IN ('failed','refunded')`, [jobId]);
  if (existing.rows[0]) return fail(res,'ALREADY_EXISTS','Escrow already created for this job',409);
  const amount = job.daily_wage * job.workers_needed * job.duration_days;
  let orderId = `dev_order_${Date.now()}`;
  if (!process.env.NODE_ENV?.includes('dev') && process.env.RAZORPAY_KEY_ID) {
    const order = await rz.orders.create({ amount, currency:'INR', receipt:`job_${jobId}_${Date.now()}`, notes:{ jobId, type:'escrow' } });
    orderId = order.id;
  }
  await db.query(`INSERT INTO payments (job_id,employer_id,amount,razorpay_order_id) VALUES ($1,$2,$3,$4)`, [jobId, req.user.userId, amount, orderId]);
  return created(res, { orderId, amount, currency:'INR', key: process.env.RAZORPAY_KEY_ID||'rzp_test_x' });
});

// POST /api/v1/payments/escrow/verify
const verifyEscrow = asyncHandler(async (req,res) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
  const secret = process.env.RAZORPAY_KEY_SECRET || 'secret';
  const expected = crypto.createHmac('sha256',secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  if (expected !== razorpaySignature && process.env.NODE_ENV !== 'development') {
    return fail(res,'SIGNATURE_INVALID','Payment signature invalid',400);
  }
  const r = await db.query(
    `UPDATE payments SET status='held_escrow', razorpay_payment_id=$1, razorpay_signature=$2, escrow_held_at=NOW()
     WHERE razorpay_order_id=$3 RETURNING *`,
    [razorpayPaymentId||'dev_pay', razorpaySignature||'dev_sig', razorpayOrderId]
  );
  if (!r.rows[0]) return fail(res,'NOT_FOUND','Payment record not found',404);
  await emit('payment.escrow_held', r.rows[0].id, r.rows[0]);
  logger.info({ paymentId: r.rows[0].id }, 'Escrow held');
  return ok(res, { message:'Payment secured in escrow', paymentId: r.rows[0].id });
});

// POST /api/v1/payments/:id/release
const releasePayment = asyncHandler(async (req,res) => {
  const payR = await db.query(`SELECT * FROM payments WHERE id=$1 AND employer_id=$2 AND status='held_escrow'`, [req.params.id, req.user.userId]);
  const pay = payR.rows[0];
  if (!pay) return fail(res,'NOT_FOUND','Escrow payment not found',404);
  const fee     = Math.floor(pay.amount * COMMISSION);
  const payout  = pay.amount - fee;
  const workers = await db.query(`SELECT worker_id FROM job_applications WHERE job_id=$1 AND status='hired'`, [pay.job_id]);
  if (!workers.rows.length) return fail(res,'NO_HIRED_WORKERS','No hired workers to release payment to',400);
  const perWorker = Math.floor(payout / workers.rows.length);

  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    for (const { worker_id } of workers.rows) {
      await client.query(`UPDATE worker_profiles SET wallet_balance=wallet_balance+$1, total_jobs_done=total_jobs_done+1 WHERE user_id=$2`, [perWorker, worker_id]);
      await client.query(`INSERT INTO wallet_transactions (worker_id,type,amount,description,reference_id) VALUES ($1,'job_payment',$2,$3,$4)`, [worker_id, perWorker, `Job payment: ${pay.job_id}`, pay.id]);
    }
    await client.query(`UPDATE payments SET status='released', platform_fee=$1, worker_payout=$2, released_at=NOW() WHERE id=$3`, [fee, payout, pay.id]);
    await client.query(`UPDATE jobs SET status='completed' WHERE id=$1`, [pay.job_id]);
    await client.query('COMMIT');
  } catch(e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }

  await emit('payment.released', pay.id, { paymentId:pay.id, jobId:pay.job_id, workerIds:workers.rows.map(w=>w.worker_id), perWorkerPayout:perWorker });
  logger.info({ paymentId:pay.id, workerCount:workers.rows.length }, 'Payment released');
  return ok(res, { message:'Payment released', perWorkerPayout:perWorker, workerCount:workers.rows.length });
});

// POST /api/v1/payments/withdraw
const withdraw = asyncHandler(async (req,res) => {
  const { amount, upiId } = req.body;
  if (!amount||amount<10000) return fail(res,'MIN_AMOUNT','Minimum withdrawal is ₹100',400);
  if (!upiId) return fail(res,'UPI_REQUIRED','UPI ID required',400);
  const wR = await db.query('SELECT wallet_balance FROM worker_profiles WHERE user_id=$1', [req.user.userId]);
  const bal = wR.rows[0]?.wallet_balance || 0;
  if (bal < amount) return fail(res,'INSUFFICIENT_BALANCE',`Balance ₹${bal/100} is less than ₹${amount/100}`,400);

  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE worker_profiles SET wallet_balance=wallet_balance-$1 WHERE user_id=$2', [amount, req.user.userId]);
    const payoutId = `ks_${req.user.userId.slice(0,8)}_${Date.now()}`;
    await client.query(`INSERT INTO wallet_transactions (worker_id,type,amount,description,reference_id) VALUES ($1,'withdrawal',$2,$3,$4)`, [req.user.userId, -amount, `UPI withdrawal to ${upiId}`, payoutId]);
    await client.query('COMMIT');
  } catch(e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }

  return ok(res, { message:'Withdrawal initiated', amount, upiId, estimatedTime:'5-30 minutes' });
});

// GET /api/v1/payments/wallet
const getWallet = asyncHandler(async (req,res) => {
  const [bal, txns] = await Promise.all([
    db.query('SELECT wallet_balance FROM worker_profiles WHERE user_id=$1', [req.user.userId]),
    db.query('SELECT * FROM wallet_transactions WHERE worker_id=$1 ORDER BY created_at DESC LIMIT 50', [req.user.userId]),
  ]);
  return ok(res, { balance: bal.rows[0]?.wallet_balance||0, transactions: txns.rows });
});

// POST /api/v1/payments/advance
const requestAdvance = asyncHandler(async (req,res) => {
  const { amount } = req.body;
  if (!amount) return fail(res,'VALIDATION_ERROR','amount required',400);
  const pR = await db.query('SELECT kaam_score FROM worker_profiles WHERE user_id=$1', [req.user.userId]);
  const score = pR.rows[0]?.kaam_score || 0;
  const max   = score>=800 ? 500000 : score>=600 ? 300000 : 100000;
  if (amount > max) return fail(res,'LIMIT_EXCEEDED',`Max advance for your KaamScore (${score}) is ₹${max/100}`,400);
  const existing = await db.query(`SELECT id FROM micro_loans WHERE worker_id=$1 AND status='disbursed'`, [req.user.userId]);
  if (existing.rows[0]) return fail(res,'PENDING_LOAN','You have an active salary advance',409);

  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE worker_profiles SET wallet_balance=wallet_balance+$1 WHERE user_id=$2', [amount, req.user.userId]);
    await client.query(`INSERT INTO micro_loans (worker_id,amount,emi_amount,status,disbursed_at) VALUES ($1,$2,$3,'disbursed',NOW())`, [req.user.userId, amount, Math.ceil(amount/3)]);
    await client.query(`INSERT INTO wallet_transactions (worker_id,type,amount,description) VALUES ($1,'advance',$2,$3)`, [req.user.userId, amount, 'Salary advance']);
    await client.query('COMMIT');
  } catch(e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }

  return created(res, { message:`₹${amount/100} credited to wallet`, amount });
});

// GET /api/v1/payments/history
const getHistory = asyncHandler(async (req,res) => {
  const r = await db.query(
    `SELECT p.*, j.title AS job_title FROM payments p JOIN jobs j ON j.id=p.job_id
     WHERE p.employer_id=$1 ORDER BY p.created_at DESC LIMIT 50`, [req.user.userId]
  );
  return ok(res, r.rows);
});

// POST /api/v1/payments/webhook
const webhook = asyncHandler(async (req,res) => {
  const sig      = req.headers['x-razorpay-signature'];
  const body     = req.body.toString();
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET||'whsecret').update(body).digest('hex');
  if (sig !== expected) return res.status(400).json({ success:false });
  const event = JSON.parse(body);
  logger.info({ event: event.event }, 'Razorpay webhook');
  if (event.event === 'payout.failed') {
    const pid = event.payload?.payout?.entity?.id;
    if (pid) logger.error({ payoutId:pid }, 'Payout failed — manual review needed');
  }
  return res.json({ success:true });
});

module.exports = { createEscrow, verifyEscrow, releasePayment, withdraw, getWallet, requestAdvance, getHistory, webhook };
