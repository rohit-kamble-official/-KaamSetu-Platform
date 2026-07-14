'use strict';
jest.mock('../../src/config/database', () => ({ query: jest.fn(), testConnection: jest.fn().mockResolvedValue(true), getClient: jest.fn() }));
jest.mock('../../src/config/redis', () => ({ get: jest.fn(), setEx: jest.fn(), del: jest.fn(), connect: jest.fn(), lRange: jest.fn().mockResolvedValue([]), lPush: jest.fn(), lTrim: jest.fn(), expire: jest.fn() }));
jest.mock('../../src/config/logger', () => ({ info: jest.fn(), error: jest.fn(), warn: jest.fn() }));
jest.mock('kafkajs', () => ({
  Kafka: jest.fn(() => ({ producer: jest.fn(() => ({ connect: jest.fn(), send: jest.fn(), disconnect: jest.fn() })) }))
}));

const request = require('supertest');
const express = require('express');
const jwt     = require('jsonwebtoken');
const { createJob, getNearby, getJob } = require('../../src/controllers/job.controller');
const { errorHandler } = require('../../src/middleware/error');
const db    = require('../../src/config/database');
const redis = require('../../src/config/redis');

process.env.JWT_SECRET = 'test_secret_32_chars_minimum_ok_12';
const token = jwt.sign({ userId:'emp-1', role:'employer' }, process.env.JWT_SECRET);
const workerToken = jwt.sign({ userId:'w-1', role:'worker' }, process.env.JWT_SECRET);

const app = express();
app.use(express.json());
app.use((req,_,next) => { try { req.user = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET); } catch {} next(); });
app.post('/jobs', createJob);
app.get('/jobs/nearby', getNearby);
app.get('/jobs/:id', getJob);
app.use(errorHandler);

describe('Job Controller', () => {
  beforeEach(() => jest.clearAllMocks());

  it('POST /jobs — validates required fields', async () => {
    const res = await request(app).post('/jobs').set('Authorization',`Bearer ${token}`).send({ title:'x' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /jobs/nearby — requires lat/lng', async () => {
    const res = await request(app).get('/jobs/nearby').set('Authorization',`Bearer ${workerToken}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('MISSING_LOCATION');
  });

  it('GET /jobs/:id — returns 404 for unknown job', async () => {
    redis.get.mockResolvedValue(null);
    db.query.mockResolvedValue({ rows:[] });
    const res = await request(app).get('/jobs/nonexistent-id').set('Authorization',`Bearer ${workerToken}`);
    expect(res.status).toBe(404);
  });
});
