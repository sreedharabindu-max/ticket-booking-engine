const pool = require('../db/pool');
const { releaseExpiredHolds } = require('../utils/expiry');
const { broadcastInventoryChange } = require('../utils/eventsBus');

const SWEEP_INTERVAL_MS = 5000;
const MAX_BACKOFF_MS = 60000;
const TRANSIENT_ERROR_CODES = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
  '57P01', // admin_shutdown
  '57P03', // cannot_connect_now
]);

let timer = null;
let isSweeping = false;
let consecutiveFailures = 0;
let nextAllowedRunAt = 0;
let lastErrorMessage = null;

function isTransientNetworkError(err) {
  if (!err) return false;
  if (err.code && TRANSIENT_ERROR_CODES.has(err.code)) return true;
  const msg = err.message || '';
  return (
    msg.includes('ENOTFOUND') ||
    msg.includes('EAI_AGAIN') ||
    msg.includes('Connection terminated unexpectedly') ||
    msg.includes('timeout')
  );
}

async function sweepOnce() {
  if (isSweeping) return;
  if (Date.now() < nextAllowedRunAt) return;

  isSweeping = true;
  let client;
  let destroyClient = false;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const result = await releaseExpiredHolds(client);
    await client.query('COMMIT');

    if (consecutiveFailures > 0) {
      console.log('[Sweeper] Database connection restored.');
      consecutiveFailures = 0;
      nextAllowedRunAt = 0;
      lastErrorMessage = null;
    }

    if (result.releasedCount > 0) {
      broadcastInventoryChange({ action: 'holds_expired', releasedCount: result.releasedCount });
      console.log(
        `[Sweeper] Expired ${result.releasedCount} hold(s), restored ${result.restoredSeats} seat(s).`
      );
    }
  } catch (err) {
    destroyClient = isTransientNetworkError(err);

    if (client && !destroyClient) {
      try {
        await client.query('ROLLBACK');
      } catch (_) {
        destroyClient = true;
      }
    }

    consecutiveFailures += 1;
    const backoffMs = Math.min(
      SWEEP_INTERVAL_MS * Math.pow(2, Math.min(consecutiveFailures - 1, 4)),
      MAX_BACKOFF_MS
    );
    nextAllowedRunAt = Date.now() + backoffMs;

    if (err.message !== lastErrorMessage) {
      lastErrorMessage = err.message;
      console.warn(
        `[Sweeper] Error releasing expired holds (${err.message}). Backing off ${Math.round(
          backoffMs / 1000
        )}s before retry.`
      );
    }
  } finally {
    if (client) client.release(destroyClient);
    isSweeping = false;
  }
}

function startSweeper() {
  if (timer) return timer;
  timer = setInterval(sweepOnce, SWEEP_INTERVAL_MS);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  console.log(`[Sweeper] Started background hold expiry job (every ${SWEEP_INTERVAL_MS}ms).`);
  return timer;
}

function stopSweeper() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

module.exports = { startSweeper, stopSweeper, sweepOnce };
