// ============================================================
// Shared auth middleware helper for all JS services
// ============================================================
'use strict';

const jwt = require('jsonwebtoken');

/**
 * requireAuth middleware factory
 * @param {...string} roles - Optional role whitelist
 */
function requireAuth(...roles) {
  return (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, error: { code: 'NO_TOKEN' } });
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
      if (roles.length && !roles.includes(req.user.role)) {
        return res.status(403).json({ success: false, error: { code: 'FORBIDDEN' } });
      }
      next();
    } catch {
      return res.status(401).json({ success: false, error: { code: 'TOKEN_INVALID' } });
    }
  };
}

module.exports = { requireAuth };
