'use strict';
const logger = require('../config/logger');

function errorHandler(err, req, res, _next) {
  logger.error({ err, url: req.url, method: req.method, userId: req.user?.userId }, 'Unhandled error');
  if (res.headersSent) return;
  const status = err.statusCode || err.status || 500;
  const code   = err.code || 'INTERNAL_ERROR';
  const msg    = status < 500 ? err.message : 'Internal server error';
  return res.status(status).json({ success: false, error: { code, message: msg } });
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function notFound(req, res) {
  return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` } });
}

module.exports = { errorHandler, asyncHandler, notFound };
