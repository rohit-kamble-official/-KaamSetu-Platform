'use strict';
const express = require('express');
const helmet  = require('helmet');
const cors    = require('cors');
const cfg     = require('./config');
const db      = require('./config/database');
const redis   = require('./config/redis');
const logger  = require('./config/logger');
const { errorHandler, notFound } = require('./middleware/error');
const jobRoutes    = require('./routes/job.routes');
const reviewRoutes = require('./routes/review.routes');

const app = express();
app.set('trust proxy', 1);
app.use(helmet()); app.use(cors({ origin: cfg.allowedOrigins, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(require('./middleware/requestLogger'));

app.get('/health', async (_, res) => { try { await db.testConnection(); await redis.ping(); res.json({ status:'ok', service:'job' }); } catch { res.status(503).json({ status:'degraded' }); } });
app.get('/ready',  async (_, res) => { try { await db.testConnection(); res.json({ ready:true }); } catch { res.status(503).json({ ready:false }); } });

app.use('/api/v1/jobs',    jobRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use(notFound); app.use(errorHandler);

async function start() {
  await redis.connect(); await db.testConnection();
  // Kafka consumer for job events
  const { Kafka } = require('kafkajs');
  const kafka    = new Kafka({ clientId:'job-service', brokers: [process.env.KAFKA_BROKER||'localhost:9092'] });
  const consumer = kafka.consumer({ groupId:'job-service-events' });
  try {
    await consumer.connect();
    await consumer.subscribe({ topics:['payment.escrow_held'] });
    await consumer.run({ eachMessage: async ({ message }) => {
      const d = JSON.parse(message.value.toString());
      if (d.jobId) await db.query(`UPDATE jobs SET status='active' WHERE id=$1 AND status='draft'`, [d.jobId]);
    }});
  } catch(e) { logger.warn(e, 'Kafka consumer not started'); }
  app.listen(cfg.port, () => logger.info({ port: cfg.port }, 'Job service started'));
}
process.on('SIGTERM', async () => { await redis.quit(); await db.pool.end(); process.exit(0); });
start().catch(e => { logger.error(e); process.exit(1); });
module.exports = { app };
