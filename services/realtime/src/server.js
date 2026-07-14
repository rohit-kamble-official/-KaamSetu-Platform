'use strict';
const express    = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const { createClient } = require('redis');
const jwt        = require('jsonwebtoken');
const { Kafka }  = require('kafkajs');
const db         = require('./config/database');
const logger     = require('./config/logger');
const cfg        = require('./config');

const app  = express();
const http = createServer(app);

const pub = createClient({ url: process.env.REDIS_URL, password: process.env.REDIS_PASSWORD||undefined });
const sub = pub.duplicate();
pub.on('error', e => logger.error(e,'Redis pub'));
sub.on('error', e => logger.error(e,'Redis sub'));

const io = new Server(http, {
  cors: { origin: cfg.allowedOrigins, credentials: true },
  transports: ['websocket','polling'],
  pingTimeout: 60000, pingInterval: 25000,
  maxHttpBufferSize: 1e6,
});

// Auth middleware for socket
io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
  if (!token) return next(new Error('AUTH_REQUIRED'));
  try { socket.user = jwt.verify(token, process.env.JWT_SECRET); next(); }
  catch { next(new Error('TOKEN_INVALID')); }
});

// Connected user map: userId -> socketId
const onlineUsers = new Map();

io.on('connection', async (socket) => {
  const { user } = socket;
  onlineUsers.set(user.userId, socket.id);
  socket.join(`user:${user.userId}`);
  if (['admin','super_admin'].includes(user.role)) socket.join('role:admin');
  logger.info({ userId: user.userId, socketId: socket.id }, 'Socket connected');

  // ── Chat
  socket.on('chat:join', async ({ roomId }) => {
    const r = await db.query(`SELECT id FROM chat_rooms WHERE id=$1 AND $2=ANY(participant_ids)`, [roomId, user.userId]).catch(()=>({rows:[]}));
    if (!r.rows[0]) { socket.emit('error',{ code:'FORBIDDEN' }); return; }
    socket.join(`chat:${roomId}`);
    socket.emit('chat:joined', { roomId });
  });

  socket.on('chat:message', async ({ roomId, content, type='text', voiceUrl, locationLat, locationLng }) => {
    if (!content?.trim() && !voiceUrl) return;
    try {
      const r = await db.query(
        `INSERT INTO messages (room_id,sender_id,content,type,voice_url,location_lat,location_lng) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [roomId, user.userId, (content||'').slice(0,2000), type, voiceUrl||null, locationLat||null, locationLng||null]
      );
      await db.query('UPDATE chat_rooms SET last_message_id=$1, updated_at=NOW() WHERE id=$2', [r.rows[0].id, roomId]);
      io.to(`chat:${roomId}`).emit('chat:message', r.rows[0]);
    } catch(e) { logger.warn(e,'Chat message failed'); }
  });

  socket.on('chat:typing',      ({ roomId }) => socket.to(`chat:${roomId}`).emit('chat:typing',      { userId: user.userId, roomId }));
  socket.on('chat:stop_typing', ({ roomId }) => socket.to(`chat:${roomId}`).emit('chat:stop_typing', { userId: user.userId, roomId }));

  socket.on('chat:read', async ({ roomId, messageId }) => {
    await db.query('UPDATE messages SET is_read=true WHERE id=$1', [messageId]).catch(()=>{});
    socket.to(`chat:${roomId}`).emit('chat:read', { userId: user.userId, messageId, roomId });
  });

  // ── Location
  socket.on('location:update', async ({ lat, lng, jobId }) => {
    if (user.role !== 'worker') return;
    await db.query(`UPDATE worker_profiles SET last_location=ST_SetSRID(ST_MakePoint($1,$2),4326),last_seen=NOW() WHERE user_id=$3`, [lng,lat,user.userId]).catch(()=>{});
    await db.query(`INSERT INTO gps_logs (worker_id,job_id,lat,lng) VALUES ($1,$2,$3,$4)`, [user.userId,jobId||null,lat,lng]).catch(()=>{});
    if (jobId) {
      const job = await db.query('SELECT employer_id FROM jobs WHERE id=$1', [jobId]).catch(()=>({rows:[]}));
      if (job.rows[0]) io.to(`user:${job.rows[0].employer_id}`).emit('worker:location',{ workerId:user.userId, lat, lng, jobId, ts: Date.now() });
    }
  });

  // ── SOS
  socket.on('sos:trigger', async ({ lat, lng }) => {
    try {
      const r = await db.query(`INSERT INTO sos_alerts (user_id,location_lat,location_lng) VALUES ($1,$2,$3) RETURNING *`, [user.userId,lat,lng]);
      io.to('role:admin').emit('sos:alert', { ...r.rows[0], userId: user.userId });
      const contacts = await db.query('SELECT contact_phone FROM emergency_contacts WHERE user_id=$1', [user.userId]);
      // Emit to Kafka for notification service to handle SMS
      const { Kafka: K } = require('kafkajs');
      const prod = (new K({ clientId:'realtime', brokers:[process.env.KAFKA_BROKER||'localhost:9092'] })).producer();
      await prod.connect();
      await prod.send({ topic:'sos.triggered', messages:[{ key:user.userId, value: JSON.stringify({ alertId:r.rows[0].id, userId:user.userId, lat, lng, emergencyContacts: contacts.rows.map(c=>c.contact_phone) }) }] });
      await prod.disconnect();
      socket.emit('sos:confirmed', { alertId: r.rows[0].id });
      logger.warn({ userId:user.userId, lat, lng }, 'SOS TRIGGERED');
    } catch(e) { logger.error(e,'SOS failed'); }
  });

  socket.on('sos:resolve', async ({ alertId }) => {
    await db.query(`UPDATE sos_alerts SET status='resolved',resolved_at=NOW() WHERE id=$1 AND user_id=$2`, [alertId,user.userId]).catch(()=>{});
    io.to('role:admin').emit('sos:resolved', { alertId });
  });

  // ── Job subscription
  socket.on('jobs:subscribe', ({ lat, lng, tradeCategory }) => {
    if (lat&&lng) socket.join(`jobs:${tradeCategory||'all'}:${Math.round(lat*10)}:${Math.round(lng*10)}`);
  });

  socket.on('disconnect', async () => {
    onlineUsers.delete(user.userId);
    if (user.role==='worker') await db.query(`UPDATE worker_profiles SET last_seen=NOW() WHERE user_id=$1`,[user.userId]).catch(()=>{});
    logger.info({ userId: user.userId }, 'Socket disconnected');
  });
});

// Kafka → Socket bridge
async function startKafkaBridge() {
  const kafka    = new Kafka({ clientId:'realtime-service', brokers:[process.env.KAFKA_BROKER||'localhost:9092'] });
  const consumer = kafka.consumer({ groupId:'realtime-bridge-group' });
  try {
    await consumer.connect();
    await consumer.subscribe({ topics:['payment.released','application.status_updated','job.created','notification.realtime'] });
    await consumer.run({ eachMessage: async ({ topic, message }) => {
      const d = JSON.parse(message.value.toString());
      switch(topic) {
        case 'payment.released':
          for(const wid of d.workerIds||[]) io.to(`user:${wid}`).emit('payment:released',{ amount:d.perWorkerPayout, jobId:d.jobId });
          break;
        case 'application.status_updated':
          if(d.worker_id) io.to(`user:${d.worker_id}`).emit('application:updated',{ jobId:d.job_id, status:d.newStatus });
          break;
        case 'job.created':
          io.to(`jobs:${d.tradeCategory||'all'}:${Math.round((d.locationLat||0)*10)}:${Math.round((d.locationLng||0)*10)}`).emit('job:new',{ jobId:d.jobId });
          break;
        case 'notification.realtime':
          if(d.userId) io.to(`user:${d.userId}`).emit('notification:new', d);
          break;
      }
    }});
    logger.info('Kafka bridge started');
  } catch(e) { logger.warn(e,'Kafka bridge not started — degraded mode'); }
}

app.get('/health', (_,res) => res.json({ status:'ok', service:'realtime', connections: io.engine.clientsCount }));
app.get('/ready',  (_,res) => res.json({ ready:true }));

async function start() {
  await pub.connect();
  await sub.connect();
  io.adapter(createAdapter(pub, sub));
  await db.testConnection();
  await startKafkaBridge();
  http.listen(cfg.port, () => logger.info({ port:cfg.port }, 'Realtime service started'));
}
process.on('SIGTERM', async () => { await pub.quit(); await sub.quit(); await db.pool.end(); process.exit(0); });
start().catch(e => { logger.error(e); process.exit(1); });
module.exports = { app, io };
