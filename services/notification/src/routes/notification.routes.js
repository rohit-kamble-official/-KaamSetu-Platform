'use strict';
const { Router } = require('express');
const db   = require('../config/database');
const { requireAuth } = require('@kaamsetu/shared-auth');
const { ok, fail } = require('../middleware/response');
const { asyncHandler } = require('../middleware/error');
const r = Router();

// WhatsApp webhook verification
r.get('/whatsapp/webhook', (req, res) => {
  if (req.query['hub.verify_token'] === process.env.WHATSAPP_VERIFY_TOKEN) return res.send(req.query['hub.challenge']);
  res.sendStatus(403);
});

// WhatsApp incoming messages
r.post('/whatsapp/webhook', asyncHandler(async (req, res) => {
  const { entry } = req.body;
  const msg = entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (msg) {
    const phone = msg.from.replace('91','');
    const text  = (msg.text?.body || msg.button?.payload || '').toLowerCase().trim();
    const user  = await db.query('SELECT id, language FROM users WHERE phone=$1', [phone]);
    if (user.rows[0] && text === 'balance') {
      const w = await db.query('SELECT wallet_balance FROM worker_profiles WHERE user_id=$1', [user.rows[0].id]);
      const bal = (w.rows[0]?.wallet_balance || 0) / 100;
      // respond via WA API — fire and forget
    }
  }
  res.sendStatus(200);
}));

// GET /api/v1/notifications (user's notifications)
r.get('/', requireAuth(), asyncHandler(async (req,res) => {
  const { page='1', limit='20' } = req.query;
  const lim = Math.min(parseInt(limit)||20,50); const off=(parseInt(page)-1)*lim;
  const [rows, unread] = await Promise.all([
    db.query(`SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`, [req.user.userId, lim, off]),
    db.query(`SELECT COUNT(*) FROM notifications WHERE user_id=$1 AND is_read=false`, [req.user.userId]),
  ]);
  return ok(res, { notifications: rows.rows, unreadCount: parseInt(unread.rows[0].count) });
}));

// PATCH /api/v1/notifications/read
r.patch('/read', requireAuth(), asyncHandler(async (req,res) => {
  const { ids } = req.body;
  if (ids?.length) await db.query(`UPDATE notifications SET is_read=true, read_at=NOW() WHERE id=ANY($1) AND user_id=$2`, [ids, req.user.userId]);
  else await db.query(`UPDATE notifications SET is_read=true, read_at=NOW() WHERE user_id=$1 AND is_read=false`, [req.user.userId]);
  return ok(res, { updated: true });
}));

// POST /api/v1/notifications/reminders (cron job endpoint)
r.post('/reminders/send', asyncHandler(async (req,res) => {
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate()+1);
  const ds = tomorrow.toISOString().split('T')[0];
  const workers = await db.query(
    `SELECT ja.worker_id, j.work_start_time, ep.company_name FROM job_applications ja
     JOIN jobs j ON j.id=ja.job_id JOIN employer_profiles ep ON ep.user_id=j.employer_id
     WHERE ja.status='hired' AND j.start_date=$1`, [ds]
  );
  const { dispatch } = require('../services/consumer');
  for (const w of workers.rows) await dispatch(w.worker_id,'schedule_reminder',{ time:w.work_start_time, employer:w.company_name });
  return ok(res, { sent: workers.rows.length });
}));

module.exports = r;
