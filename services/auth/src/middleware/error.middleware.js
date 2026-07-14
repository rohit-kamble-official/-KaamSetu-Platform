'use strict';

const { logger } = require('../server');

function errorHandler(err, req, res, _next) {
  logger.error({ err, url: req.url, method: req.method }, 'Unhandled error');
  res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
}

function requestLogger(req, _res, next) {
  logger.info({ method: req.method, url: req.url, ip: req.ip }, 'Incoming request');
  next();
}

module.exports = { errorHandler, requestLogger };
