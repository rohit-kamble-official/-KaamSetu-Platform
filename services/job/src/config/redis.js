'use strict';
const { createClient } = require('redis');
const cfg = require('./index');

const client = createClient({
  url: cfg.redis.url,
  password: cfg.redis.password || undefined,
  socket: { reconnectStrategy: (retries) => Math.min(retries * 100, 3000) },
});

client.on('error', (err) => console.error('[Redis] Error:', err.message));
client.on('reconnecting', () => console.log('[Redis] Reconnecting...'));

module.exports = client;
