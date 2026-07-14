'use strict';
const { z } = require('zod');

const SendOTPSchema = z.object({
  phone:    z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian mobile number'),
  role:     z.enum(['worker','employer']),
  language: z.enum(['hi','mr','en','ta','te','bn','kn','gu','pa']).default('hi'),
});

const VerifyOTPSchema = z.object({
  phone:    z.string().regex(/^[6-9]\d{9}$/),
  otp:      z.string().length(6).regex(/^\d+$/),
  deviceId: z.string().min(8).max(128),
  fcmToken: z.string().optional(),
  platform: z.enum(['android','ios','web']).optional(),
});

const RefreshSchema   = z.object({ refreshToken: z.string().min(10) });
const LogoutSchema    = z.object({ refreshToken: z.string().optional() });

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: result.error.errors[0].message, details: result.error.errors },
      });
    }
    req.validated = result.data;
    next();
  };
}

module.exports = { SendOTPSchema, VerifyOTPSchema, RefreshSchema, LogoutSchema, validate };
