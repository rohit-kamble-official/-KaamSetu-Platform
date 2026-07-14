'use strict';
const logger = require('../config/logger');

module.exports = (req, _res, next) => {
  logger.info({ method: req.method, url: req.url, ip: req.ip, ua: req.headers['user-agent']?.slice(0,80) }, 'Request');
  next();
};
