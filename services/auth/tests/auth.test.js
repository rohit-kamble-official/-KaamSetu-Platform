// ============================================================
// KaamSetu — Auth Service Tests (JavaScript)
// ============================================================
'use strict';

const request = require('supertest');
const express = require('express');

// Mock external deps
jest.mock('axios');
jest.mock('../src/server', () => ({
  db: { query: jest.fn() },
  redis: {
    get: jest.fn(),
    set: jest.fn(),
    setEx: jest.fn(),
    del: jest.fn(),
    ping: jest.fn().mockResolvedValue('PONG'),
    connect: jest.fn().mockResolvedValue(true),
  },
  logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
}));

const { sendOTP, verifyOTP } = require('../src/controllers/auth.controller');
const { redis } = require('../src/server');

const app = express();
app.use(express.json());
app.post('/auth/send-otp', sendOTP);
app.post('/auth/verify-otp', verifyOTP);

describe('Auth Controller', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('POST /auth/send-otp', () => {
    it('should return 400 for invalid phone number', async () => {
      const res = await request(app).post('/auth/send-otp').send({ phone: '12345', role: 'worker' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for invalid role', async () => {
      const res = await request(app).post('/auth/send-otp').send({ phone: '9876543210', role: 'invalid' });
      expect(res.status).toBe(400);
    });

    it('should send OTP for valid phone in dev mode', async () => {
      redis.get.mockResolvedValue(null);
      redis.setEx.mockResolvedValue(true);

      const res = await request(app).post('/auth/send-otp').send({ phone: '9876543210', role: 'worker', language: 'en' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toBe('OTP sent successfully');
    });

    it('should return 429 during cooldown', async () => {
      redis.get.mockResolvedValue('1'); // cooldown active

      const res = await request(app).post('/auth/send-otp').send({ phone: '9876543210', role: 'worker' });
      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe('OTP_COOLDOWN');
    });
  });
});
