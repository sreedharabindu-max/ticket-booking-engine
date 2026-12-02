const { Pool } = require('pg');
require('dotenv').config();

const databaseUrl = process.env.DATABASE_URL;
const isLocalDb =
  databaseUrl &&
  (databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')) &&
  !databaseUrl.includes('sslmode=require');

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: isLocalDb ? false : { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 60000,
  connectionTimeoutMillis: 30000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

const TRANSIENT_CODES = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
  '57P01',
  '57P03',
]);

function isTransientDbError(err) {
  if (!err) return false;
  if (err.code && TRANSIENT_CODES.has(err.code)) return true;
  const msg = err.message || '';
  return (
    msg.includes('ENOTFOUND') ||
    msg.includes('EAI_AGAIN') ||
    msg.includes('Connection terminated unexpectedly') ||
    msg.includes('timeout')
  );
}

async function resilientQuery(text, params) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await pool.query(text, params);
    } catch (err) {
      if (attempt === 0 && isTransientDbError(err)) {
        await new Promise((r) => setTimeout(r, 150));
        continue;
      }
      throw err;
    }
  }
}

/**
 * Acquires a pool client and executes BEGIN, retrying on stale/dropped sockets
 * before any transaction work begins.
 */
async function beginResilientTransaction() {
  for (let attempt = 0; attempt < 2; attempt++) {
    let client;
    try {
      client = await pool.connect();
      await client.query('BEGIN');
      return client;
    } catch (err) {
      if (client) {
        client.release(true);
      }
      if (attempt === 0 && isTransientDbError(err)) {
        await new Promise((r) => setTimeout(r, 150));
        continue;
      }
      throw err;
    }
  }
}

/**
 * Runs a read/idempotent transaction callback with one automatic retry on transient
 * socket/DNS errors (e.g. Neon pooler closing an idle socket).
 */
async function withResilientTransaction(fn) {
  for (let attempt = 0; attempt < 2; attempt++) {
    let client;
    let destroyClient = false;
    try {
      client = await pool.connect();
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      destroyClient = isTransientDbError(err);
      if (client && !destroyClient) {
        try {
          await client.query('ROLLBACK');
        } catch (_) {
          destroyClient = true;
        }
      }
      if (attempt === 0 && destroyClient) {
        await new Promise((r) => setTimeout(r, 150));
        continue;
      }
      throw err;
    } finally {
      if (client) client.release(destroyClient);
    }
  }
}

pool.resilientQuery = resilientQuery;
pool.beginResilientTransaction = beginResilientTransaction;
pool.withResilientTransaction = withResilientTransaction;
pool.isTransientDbError = isTransientDbError;

module.exports = pool;
