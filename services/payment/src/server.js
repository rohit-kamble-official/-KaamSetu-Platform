'use strict';
const express = require('express');
const helmet  = require('helmet');
const cors    = require('cors');
const cfg     = require('./config');
const db      = require('./config/database');
const redis   = require('./config/redis');
const logger  = require('./config/logger');
const { errorHandler, notFound } = require('./middleware/error');
const payRoutes = require('./routes/payment.routes');

const app = express();
app.set('trust proxy',1);
app.use(helmet()); app.use(cors({ origin: cfg.allowedOrigins, credentials:true }));
// Raw body for webhook signature verification
app.use('/api/v1/payments/webhook', express.raw({ type:'application/json' }));
app.use(express.json({ limit:'2mb' }));
app.use(require('./middleware/requestLogger'));
app.get('/health', async (_,res) => { try { await db.testConnection(); res.json({ status:'ok', service:'payment' }); } catch { res.status(503).json({ status:'degraded' }); } });
app.get('/ready',  async (_,res) => { try { await db.testConnection(); res.json({ ready:true }); } catch { res.status(503).json({ ready:false }); } });
app.use('/api/v1/payments', payRoutes);
app.use(notFound); app.use(errorHandler);

async function start() {
  await redis.connect(); await db.testConnection();
  app.listen(cfg.port, () => logger.info({ port:cfg.port }, 'Payment service started'));
}
process.on('SIGTERM', async () => { await redis.quit(); await db.pool.end(); process.exit(0); });
start().catch(e => { logger.error(e); process.exit(1); });
module.exports = { app };
