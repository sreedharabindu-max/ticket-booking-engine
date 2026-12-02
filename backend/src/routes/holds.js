const express = require('express');
const { validate: isUuid } = require('uuid');
const pool = require('../db/pool');
const authenticateToken = require('../middleware/auth');
const { releaseExpiredHolds } = require('../utils/expiry');
const { broadcastInventoryChange } = require('../utils/eventsBus');

const router = express.Router();

router.post('/', authenticateToken, async (req, res) => {
  const { event_id, seats_count } = req.body || {};

  if (!event_id || typeof event_id !== 'string' || !isUuid(event_id)) {
    return res.status(400).json({ error: 'Valid event_id (UUID) is required' });
  }

  const seats = Number(seats_count);
  if (!Number.isInteger(seats) || seats < 1) {
    return res.status(400).json({ error: 'seats_count must be a positive integer (>= 1)' });
  }

  let client;
  let destroyClient = false;
  try {
    client = await pool.beginResilientTransaction();

    // G2: Release any expired holds for this event lazily inside the transaction
    await releaseExpiredHolds(client, event_id);

    // G1: Atomic conditional seat deduction
    const updateRes = await client.query(
      `UPDATE events
       SET available_seats = available_seats - $1
       WHERE id = $2 AND available_seats >= $1
       RETURNING *`,
      [seats, event_id]
    );

    if (updateRes.rowCount === 0) {
      const existsRes = await client.query(
        `SELECT id FROM events WHERE id = $1`,
        [event_id]
      );
      await client.query('ROLLBACK');
      if (existsRes.rowCount === 0) {
        return res.status(404).json({ error: 'Event not found' });
      }
      return res.status(409).json({ error: 'Not enough seats available' });
    }

    const holdRes = await client.query(
      `INSERT INTO holds (event_id, user_id, seats_count, status, expires_at)
       VALUES ($1, $2, $3, 'ACTIVE', NOW() + INTERVAL '2 minutes')
       RETURNING *`,
      [event_id, req.user.id, seats]
    );

    await client.query('COMMIT');
    broadcastInventoryChange({ action: 'hold_created', eventId: event_id });
    return res.status(201).json({
      ...holdRes.rows[0],
      event_available_seats: updateRes.rows[0].available_seats,
    });
  } catch (err) {
    destroyClient = pool.isTransientDbError(err);
    if (client && !destroyClient) {
      try {
        await client.query('ROLLBACK');
      } catch (_) {
        destroyClient = true;
      }
    }
    console.error('Create hold error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    if (client) client.release(destroyClient);
  }
});

router.post('/:id/cancel', authenticateToken, async (req, res) => {
  const holdId = req.params.id;
  if (!isUuid(holdId)) {
    return res.status(400).json({ error: 'Invalid hold ID' });
  }

  let client;
  let destroyClient = false;
  try {
    client = await pool.beginResilientTransaction();

    const { rows } = await client.query(
      `SELECT * FROM holds WHERE id = $1 FOR UPDATE`,
      [holdId]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Hold not found' });
    }

    const hold = rows[0];

    // G4: Server-side ownership check
    if (hold.user_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Forbidden: you do not own this hold' });
    }

    if (hold.status === 'ACTIVE' && new Date(hold.expires_at) <= new Date()) {
      await client.query(`UPDATE holds SET status = 'EXPIRED' WHERE id = $1`, [hold.id]);
      await client.query(
        `UPDATE events SET available_seats = available_seats + $1 WHERE id = $2`,
        [hold.seats_count, hold.event_id]
      );
      await client.query('COMMIT');
      return res.status(410).json({ error: 'Hold has already expired' });
    }

    if (hold.status !== 'ACTIVE') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Hold cannot be cancelled (status: ${hold.status})` });
    }

    const updatedHoldRes = await client.query(
      `UPDATE holds SET status = 'CANCELLED' WHERE id = $1 RETURNING *`,
      [hold.id]
    );

    await client.query(
      `UPDATE events SET available_seats = available_seats + $1 WHERE id = $2`,
      [hold.seats_count, hold.event_id]
    );

    await client.query('COMMIT');
    broadcastInventoryChange({ action: 'hold_cancelled', eventId: hold.event_id });
    return res.status(200).json(updatedHoldRes.rows[0]);
  } catch (err) {
    destroyClient = pool.isTransientDbError(err);
    if (client && !destroyClient) {
      try {
        await client.query('ROLLBACK');
      } catch (_) {
        destroyClient = true;
      }
    }
    console.error('Cancel hold error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    if (client) client.release(destroyClient);
  }
});

router.post('/:id/extend', authenticateToken, async (req, res) => {
  const holdId = req.params.id;
  if (!isUuid(holdId)) {
    return res.status(400).json({ error: 'Invalid hold ID' });
  }

  let client;
  let destroyClient = false;
  try {
    client = await pool.beginResilientTransaction();

    const { rows } = await client.query(
      `SELECT * FROM holds WHERE id = $1 FOR UPDATE`,
      [holdId]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Hold not found' });
    }

    const hold = rows[0];

    // G4: Server-side ownership check
    if (hold.user_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Forbidden: you do not own this hold' });
    }

    if (hold.status === 'ACTIVE' && new Date(hold.expires_at) <= new Date()) {
      await client.query(`UPDATE holds SET status = 'EXPIRED' WHERE id = $1`, [hold.id]);
      await client.query(
        `UPDATE events SET available_seats = available_seats + $1 WHERE id = $2`,
        [hold.seats_count, hold.event_id]
      );
      await client.query('COMMIT');
      broadcastInventoryChange({ action: 'hold_expired', eventId: hold.event_id });
      return res.status(410).json({ error: 'Hold has already expired' });
    }

    if (hold.status !== 'ACTIVE') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Hold cannot be extended (status: ${hold.status})` });
    }

    if ((hold.extended_count || 0) >= 1) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Hold has already been extended once' });
    }

    const updatedRes = await client.query(
      `UPDATE holds
       SET expires_at = LEAST(created_at + INTERVAL '3 minutes', expires_at + INTERVAL '1 minute'),
           extended_count = extended_count + 1
       WHERE id = $1
       RETURNING *`,
      [hold.id]
    );

    await client.query('COMMIT');
    broadcastInventoryChange({ action: 'hold_extended', eventId: hold.event_id });
    return res.status(200).json(updatedRes.rows[0]);
  } catch (err) {
    destroyClient = pool.isTransientDbError(err);
    if (client && !destroyClient) {
      try {
        await client.query('ROLLBACK');
      } catch (_) {
        destroyClient = true;
      }
    }
    console.error('Extend hold error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    if (client) client.release(destroyClient);
  }
});

module.exports = router;
