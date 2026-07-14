'use strict';

const jwt = require('jsonwebtoken');
const { redis } = require('../server');

/**
 * @param {import('express').Request & { user?: object }} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: { code: 'NO_TOKEN', message: 'Authorization required' } });
  }
  const token = header.split(' ')[1];
  redis.get(`blacklist:${token}`).then((blacklisted) => {
    if (blacklisted) return res.status(401).json({ success: false, error: { code: 'TOKEN_REVOKED', message: 'Token revoked' } });
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch {
      return res.status(401).json({ success: false, error: { code: 'TOKEN_INVALID', message: 'Invalid or expired token' } });
    }
  }).catch((err) => {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Auth check failed' } });
  });
}

/**
 * @param {...string} roles
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } });
    }
    next();
  };
}

module.exports = { authMiddleware, requireRole };
