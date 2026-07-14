'use strict';
const express     = require('express');
const helmet      = require('helmet');
const cors        = require('cors');
const rateLimit   = require('express-rate-limit');
const swaggerUi   = require('swagger-ui-express');
const YAML        = require('yamljs');
const path        = require('path');
const cfg         = require('./config');
const db          = require('./config/database');
const redis       = require('./config/redis');
const logger      = require('./config/logger');
const reqLog      = require('./middleware/requestLogger');
const { errorHandler, notFound } = require('./middleware/error');
const authRoutes  = require('./routes/auth.routes');
const kycRoutes   = require('./routes/kyc.routes');

const app = express();

// Security
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'"],
      styleSrc:   ["'self'", "'unsafe-inline'"],
    },
  },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
}));
app.use(cors({
  origin: cfg.allowedOrigins,
  credentials: true,
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization','X-Device-ID'],
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(reqLog);

// Global rate limit
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, max: 100,
  standardHeaders: true, legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Too many requests' } },
  skip: (req) => req.path === '/health',
}));

// Health
app.get('/health', async (_req, res) => {
  try {
    await db.testConnection();
    await redis.ping();
    res.json({ status: 'ok', service: 'auth', ts: new Date(), version: '1.0.0' });
  } catch (err) {
    res.status(503).json({ status: 'degraded', error: String(err) });
  }
});

app.get('/ready', async (_req, res) => {
  try {
    await db.testConnection();
    res.json({ ready: true });
  } catch {
    res.status(503).json({ ready: false });
  }
});

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/kyc',  kycRoutes);

app.use(notFound);
app.use(errorHandler);

// Bootstrap
let server;
async function start() {
  await redis.connect();
  logger.info('Redis connected');
  await db.testConnection();
  logger.info('PostgreSQL connected');
  server = app.listen(cfg.port, () => logger.info({ port: cfg.port }, 'Auth service started'));
}

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down');
  server?.close(async () => {
    await redis.quit();
    await db.pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

start().catch((err) => { logger.error(err, 'Startup failed'); process.exit(1); });

module.exports = { app };
