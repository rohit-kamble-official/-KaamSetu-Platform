'use strict';
const required = (name) => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
};
module.exports = {
  port:              parseInt(process.env.PORT || '3006'),
  nodeEnv:           process.env.NODE_ENV || 'development',
  isDev:             process.env.NODE_ENV !== 'production',
  database: {
    url:             required('DATABASE_URL'),
    poolMax:         20,
    idleTimeoutMs:   30000,
  },
  redis: {
    url:             process.env.REDIS_URL || 'redis://localhost:6379',
    password:        process.env.REDIS_PASSWORD,
  },
  jwt: {
    secret:          required('JWT_SECRET'),
    refreshSecret:   required('JWT_REFRESH_SECRET'),
    accessExpiry:    '15m',
    refreshExpiry:   '30d',
  },
  kafka: {
    broker:          process.env.KAFKA_BROKER || 'localhost:9092',
    clientId:        'notification-service',
  },
  otp: {
    ttlSeconds:      120,
    maxAttempts:     3,
    cooldownSeconds: 60,
    devOtp:          '123456',
  },
  msg91: {
    authKey:         process.env.MSG91_AUTH_KEY,
    sender:          'KAAMSETU',
  },
  uidai: {
    apiUrl:          process.env.UIDAI_API_URL || 'https://stage1.uidai.gov.in/auth',
    apiKey:          process.env.UIDAI_API_KEY,
  },
  aadhaar: {
    encryptKey:      process.env.AADHAAR_ENCRYPT_KEY,
  },
  aiService: {
    url:             process.env.AI_SERVICE_URL || 'http://localhost:8001',
  },
  allowedOrigins:    (process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(','),
};
