'use strict';
const express   = require('express');
const helmet    = require('helmet');
const cors      = require('cors');
const multer    = require('multer');
const cfg       = require('./config');
const db        = require('./config/database');
const redis     = require('./config/redis');
const logger    = require('./config/logger');
const rl        = require('./middleware/requestLogger');
const { errorHandler, notFound } = require('./middleware/error');
const userRoutes = require('./routes/user.routes');

const app  = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: cfg.allowedOrigins, credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.use(rl);

app.get('/health', async (_,res) => { try { await db.testConnection(); await redis.ping(); res.json({ status:'ok', service:'user' }); } catch(e){ res.status(503).json({ status:'degraded' }); } });
app.get('/ready',  async (_,res) => { try { await db.testConnection(); res.json({ ready:true }); } catch { res.status(503).json({ ready:false }); } });

app.use('/api/v1/users', userRoutes);
app.use(notFound);
app.use(errorHandler);

async function start() {
  await redis.connect(); await db.testConnection();
  app.listen(cfg.port, () => logger.info({ port: cfg.port }, 'User service started'));
}
process.on('SIGTERM', async () => { await redis.quit(); await db.pool.end(); process.exit(0); });
start().catch(e => { logger.error(e); process.exit(1); });
module.exports = { app };
