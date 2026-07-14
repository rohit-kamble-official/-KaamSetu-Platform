'use strict';
const { z } = require('zod');

const AadhaarOTPSchema    = z.object({ aadhaarNumber: z.string().length(12).regex(/^\d+$/) });
const AadhaarVerifySchema = z.object({ aadhaarNumber: z.string().length(12).regex(/^\d+$/), otp: z.string().length(6) });
const BankVerifySchema    = z.object({
  accountNumber: z.string().min(9).max(18).regex(/^\d+$/),
  ifsc:          z.string().length(11).regex(/^[A-Z]{4}0[A-Z0-9]{6}$/),
  upiId:         z.string().optional(),
});

function validate(schema) {
  return (req, res, next) => {
    const r = schema.safeParse(req.body);
    if (!r.success) return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: r.error.errors[0].message } });
    req.validated = r.data;
    next();
  };
}

module.exports = { AadhaarOTPSchema, AadhaarVerifySchema, BankVerifySchema, validate };
