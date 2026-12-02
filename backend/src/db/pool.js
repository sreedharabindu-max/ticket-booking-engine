const { Pool } = require('pg');
require('dotenv').config();

const rawDatabaseUrl = process.env.DATABASE_URL;
const isLocalDb =
  rawDatabaseUrl &&
  (rawDatabaseUrl.includes('localhost') || rawDatabaseUrl.includes('127.0.0.1')) &&
  !rawDatabaseUrl.includes('sslmode=require');

// Normalize sslmode=require to avoid pg-connection-string v2 deprecation warnings
const databaseUrl =
  rawDatabaseUrl &&
  rawDatabaseUrl.includes('sslmode=require') &&
  !rawDatabaseUrl.includes('uselibpqcompat=')
    ? rawDatabaseUrl.replace('sslmode=require', 'uselibpqcompat=true&sslmode=require')
    : rawDatabaseUrl;

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: isLocalDb ? false : { rejectUnauthorized: false },
  max: 5,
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

const RETRY_DELAYS_MS = [250, 600, 1200];

async function resilientQuery(text, params) {
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await pool.query(text, params);
    } catch (err) {
      if (attempt < RETRY_DELAYS_MS.length && isTransientDbError(err)) {
        await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
        continue;
      }
      throw err;
    }
  }
}

/**
 * Acquires a pool client and executes BEGIN, retrying on transient DNS/socket
 * drops before any transaction work begins.
 */
async function beginResilientTransaction() {
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    let client;
    try {
      client = await pool.connect();
      await client.query('BEGIN');
      return client;
    } catch (err) {
      if (client) {
        client.release(true);
      }
      if (attempt < RETRY_DELAYS_MS.length && isTransientDbError(err)) {
        await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
        continue;
      }
      throw err;
    }
  }
}

/**
 * Runs a read/idempotent transaction callback with retries on transient
 * socket/DNS errors (e.g. Neon pooler closing an idle socket).
 */
async function withResilientTransaction(fn) {
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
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
      if (attempt < RETRY_DELAYS_MS.length && destroyClient) {
        await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
        continue;
      }
      throw err;
    } finally {
      if (client) client.release(destroyClient);
    }
  }
}

async function warmupPool(count = 2) {
  try {
    const clients = await Promise.all(
      Array.from({ length: count }, () => pool.connect())
    );
    await Promise.all(clients.map((c) => c.query('SELECT 1').finally(() => c.release())));
  } catch (_) {
    // non-fatal; pool will connect lazily on demand
  }
}

pool.resilientQuery = resilientQuery;
pool.beginResilientTransaction = beginResilientTransaction;
pool.withResilientTransaction = withResilientTransaction;
pool.isTransientDbError = isTransientDbError;
pool.warmupPool = warmupPool;

module.exports = pool;
