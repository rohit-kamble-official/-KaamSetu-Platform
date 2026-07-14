'use strict';
const jwt = require('jsonwebtoken');

const ROLES = { WORKER: 'worker', EMPLOYER: 'employer', ADMIN: 'admin', SUPER_ADMIN: 'super_admin' };
const PERMISSIONS = {
  worker:      ['jobs:read','jobs:apply','wallet:read','wallet:withdraw','kyc:write','profile:write','chat:write','sos:trigger'],
  employer:    ['jobs:write','jobs:read','payments:write','payments:read','workers:read','chat:write','tracker:read'],
  admin:       ['admin:read','admin:write','users:read','users:write','fraud:write','payments:force','sos:resolve','kyc:review'],
  super_admin: ['*'],
};

function verifyToken(token, secret) {
  return jwt.verify(token, secret || process.env.JWT_SECRET);
}

function requireAuth(...roles) {
  return (req, res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer '))
      return res.status(401).json({ success:false, error:{ code:'NO_TOKEN', message:'Authorization required' } });
    try {
      req.user = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
      if (roles.length && !roles.includes(req.user.role))
        return res.status(403).json({ success:false, error:{ code:'FORBIDDEN', message:'Insufficient permissions' } });
      next();
    } catch(e) {
      const code = e.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID';
      return res.status(401).json({ success:false, error:{ code, message: e.message } });
    }
  };
}

function requirePermission(permission) {
  return (req, res, next) => {
    const role = req.user?.role;
    const perms = PERMISSIONS[role] || [];
    if (!perms.includes('*') && !perms.includes(permission))
      return res.status(403).json({ success:false, error:{ code:'FORBIDDEN', message:`Missing permission: ${permission}` } });
    next();
  };
}

function generateTokens(payload) {
  const accessToken  = jwt.sign(payload, process.env.JWT_SECRET,         { expiresIn: '15m' });
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: '30d' });
  return { accessToken, refreshToken };
}

module.exports = { ROLES, PERMISSIONS, verifyToken, requireAuth, requirePermission, generateTokens };
