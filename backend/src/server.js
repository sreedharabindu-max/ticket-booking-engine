const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const pool = require('./db/pool');
const { seedDefaultEvents } = require('./db/seed');
const authRoutes = require('./routes/auth');
const eventRoutes = require('./routes/events');
const holdRoutes = require('./routes/holds');
const bookingRoutes = require('./routes/bookings');
const { startSweeper, stopSweeper } = require('./jobs/sweeper');
const { closeAllClients, getClientCount } = require('./utils/eventsBus');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res) => {
  const started = Date.now();
  try {
    await pool.resilientQuery('SELECT 1');
    return res.status(200).json({
      status: 'ok',
      database: 'connected',
      latencyMs: Date.now() - started,
      sseClients: getClientCount(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(503).json({
      status: 'error',
      database: 'disconnected',
      latencyMs: Date.now() - started,
      error: err.message,
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/holds', holdRoutes);
app.use('/api/bookings', bookingRoutes);

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  console.error('Unhandled error:', err);
  return res.status(500).json({ error: 'Internal server error' });
});

async function ensureSchema() {
  try {
    const sql = fs.readFileSync(path.join(__dirname, 'db', 'init.sql'), 'utf8');
    await pool.withResilientTransaction(async (client) => {
      await client.query(sql);
      await seedDefaultEvents(client);
    });
    console.log('[DB] Schema verified and default catalog seeded.');
  } catch (err) {
    console.error('[DB] Schema auto-check failed:', err.message);
  }
}

if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log(`Event Seat Booking API running on http://localhost:${PORT}`);
    ensureSchema().finally(() => {
      pool.warmupPool(2);
      startSweeper();
    });
  });

  const shutdown = async () => {
    stopSweeper();
    closeAllClients();
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = app;
