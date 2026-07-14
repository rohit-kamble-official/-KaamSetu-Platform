'use strict';
jest.mock('../../src/config/database', () => ({ query: jest.fn(), testConnection: jest.fn().mockResolvedValue(true) }));
jest.mock('../../src/config/redis', () => ({ get: jest.fn(), setEx: jest.fn(), del: jest.fn(), ping: jest.fn().mockResolvedValue('PONG'), connect: jest.fn(), quit: jest.fn() }));
jest.mock('../../src/config/logger', () => ({ info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() }));
jest.mock('axios');

const request = require('supertest');
const express = require('express');
const { sendOTP, verifyOTP } = require('../../src/controllers/auth.controller');
const { validate, SendOTPSchema, VerifyOTPSchema } = require('../../src/validators/auth.validator');
const { errorHandler } = require('../../src/middleware/error');
const redis = require('../../src/config/redis');
const db    = require('../../src/config/database');

const app = express();
app.use(express.json());
app.post('/send-otp',   validate(SendOTPSchema),   sendOTP);
app.post('/verify-otp', validate(VerifyOTPSchema),  verifyOTP);
app.use(errorHandler);

describe('Auth Controller', () => {
  beforeEach(() => { jest.clearAllMocks(); process.env.NODE_ENV = 'development'; process.env.JWT_SECRET = 'test_secret_32_bytes_min_length_ok'; process.env.JWT_REFRESH_SECRET = 'test_refresh_32_bytes_min_ok_12'; });

  describe('POST /send-otp', () => {
    it('returns 400 for invalid phone', async () => {
      const res = await request(app).post('/send-otp').send({ phone: '12345', role: 'worker' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 for invalid role', async () => {
      const res = await request(app).post('/send-otp').send({ phone: '9876543210', role: 'hacker' });
      expect(res.status).toBe(400);
    });

    it('sends OTP in dev mode', async () => {
      redis.get.mockResolvedValue(null);
      redis.setEx.mockResolvedValue(true);
      const res = await request(app).post('/send-otp').send({ phone: '9876543210', role: 'worker', language: 'hi' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.expiresIn).toBe(120);
    });

    it('returns 429 on cooldown', async () => {
      redis.get.mockResolvedValue('1');
      const res = await request(app).post('/send-otp').send({ phone: '9876543210', role: 'worker' });
      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe('OTP_COOLDOWN');
    });
  });

  describe('POST /verify-otp', () => {
    it('returns 400 if OTP expired', async () => {
      redis.get.mockResolvedValue(null);
      const res = await request(app).post('/verify-otp').send({ phone:'9876543210', otp:'123456', deviceId:'device123456789' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('OTP_EXPIRED');
    });

    it('returns 401 for wrong OTP', async () => {
      redis.get.mockResolvedValue(JSON.stringify({ otp:'654321', role:'worker', language:'hi', attempts:0 }));
      redis.setEx.mockResolvedValue(true);
      const res = await request(app).post('/verify-otp').send({ phone:'9876543210', otp:'123456', deviceId:'device123456789' });
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('OTP_INVALID');
    });

    it('returns tokens for correct OTP', async () => {
      redis.get.mockResolvedValue(JSON.stringify({ otp:'123456', role:'worker', language:'hi', attempts:0 }));
      redis.del.mockResolvedValue(true);
      redis.setEx.mockResolvedValue(true);
      db.query.mockResolvedValue({ rows:[{ id:'uuid-1', phone:'9876543210', role:'worker', language:'hi', kyc_status:'none', is_active:true }] });
      const res = await request(app).post('/verify-otp').send({ phone:'9876543210', otp:'123456', deviceId:'device123456789' });
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('accessToken');
      expect(res.body.data).toHaveProperty('refreshToken');
    });
  });
});
