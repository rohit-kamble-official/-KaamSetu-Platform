'use strict';
const { Pool } = require('pg');
const cfg = require('./index');

const pool = new Pool({
  connectionString: cfg.database.url,
  max:              cfg.database.poolMax,
  idleTimeoutMillis: cfg.database.idleTimeoutMs,
  connectionTimeoutMillis: 3000,
});

pool.on('error', (err) => {
  console.error('[DB] Unexpected pool error', err);
});

/** @param {string} text @param {any[]} params */
async function query(text, params) {
  const start = Date.now();
  const res = await pool.query(text, params);
  const dur = Date.now() - start;
  if (dur > 1000) console.warn(`[DB] Slow query (${dur}ms): ${text.slice(0,80)}`);
  return res;
}

async function getClient() { return pool.connect(); }
async function testConnection() { await pool.query('SELECT 1'); }

module.exports = { pool, query, getClient, testConnection };
