'use strict';
const { Router } = require('express');
const c = require('../controllers/kyc.controller');
const v = require('../validators/kyc.validator');
const { requireAuth } = require('../middleware/auth');

const r = Router();
r.use(requireAuth('worker'));
r.get('/status',          c.getKycStatus);
r.post('/aadhaar/send-otp', v.validate(v.AadhaarOTPSchema),    c.sendAadhaarOTP);
r.post('/aadhaar/verify',   v.validate(v.AadhaarVerifySchema),  c.verifyAadhaarOTP);
r.post('/face/verify',      c.verifyFace);
r.post('/bank/verify',      v.validate(v.BankVerifySchema),     c.verifyBank);

module.exports = r;
