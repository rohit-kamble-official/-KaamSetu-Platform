'use strict';
const pino = require('pino');
const cfg = require('./index');

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: cfg.isDev ? { target: 'pino-pretty', options: { colorize: true } } : undefined,
  base: { service: cfg.kafka.clientId },
  timestamp: pino.stdTimeFunctions.isoTime,
});

module.exports = logger;
