'use strict';
const { Router } = require('express');
const rateLimit  = require('express-rate-limit');
const c = require('../controllers/auth.controller');
const v = require('../validators/auth.validator');
const { requireAuth } = require('../middleware/auth');

const otpLimiter = rateLimit({ windowMs: 60*1000, max: 3, message: { success:false, error:{ code:'OTP_RATE_LIMIT', message:'Max 3 OTP requests per minute' } } });
const r = Router();

r.post('/send-otp',   otpLimiter, v.validate(v.SendOTPSchema),   c.sendOTP);
r.post('/verify-otp', v.validate(v.VerifyOTPSchema),              c.verifyOTP);
r.post('/refresh',    v.validate(v.RefreshSchema),                c.refreshToken);
r.post('/logout',     requireAuth(), v.validate(v.LogoutSchema),  c.logout);
r.get('/me',          requireAuth(), c.getMe);

module.exports = r;
