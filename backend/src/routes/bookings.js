const express = require('express');
const { validate: isUuid } = require('uuid');
const pool = require('../db/pool');
const authenticateToken = require('../middleware/auth');
const { releaseExpiredHolds } = require('../utils/expiry');
const { broadcastInventoryChange } = require('../utils/eventsBus');

const router = express.Router();

router.post('/confirm', authenticateToken, async (req, res) => {
  const { hold_id, idempotency_key } = req.body || {};

  if (!hold_id || typeof hold_id !== 'string' || !isUuid(hold_id)) {
    return res.status(400).json({ error: 'Valid hold_id (UUID) is required' });
  }
  if (
    !idempotency_key ||
    typeof idempotency_key !== 'string' ||
    !idempotency_key.trim() ||
    idempotency_key.trim().length > 150
  ) {
    return res.status(400).json({ error: 'Valid idempotency_key (1-150 chars) is required' });
  }

  const key = idempotency_key.trim();

  let client;
  let destroyClient = false;
  try {
    client = await pool.beginResilientTransaction();

    // G3: Idempotency check before locking hold
    const existingRes = await client.query(
      `SELECT * FROM bookings WHERE idempotency_key = $1`,
      [key]
    );

    if (existingRes.rows.length > 0) {
      const existingBooking = existingRes.rows[0];
      if (existingBooking.user_id !== req.user.id) {
        await client.query('ROLLBACK');
        return res.status(403).json({ error: 'Forbidden: idempotency key belongs to another user' });
      }
      await client.query('COMMIT');
      return res.status(200).json(existingBooking);
    }

    // Lock the hold row
    const holdRes = await client.query(
      `SELECT * FROM holds WHERE id = $1 FOR UPDATE`,
      [hold_id]
    );

    if (holdRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Hold not found' });
    }

    const hold = holdRes.rows[0];

    // G4: Ownership check
    if (hold.user_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Forbidden: you do not own this hold' });
    }

    // Re-check idempotency key after acquiring hold lock in case a concurrent
    // identical request committed while we were waiting on FOR UPDATE.
    const postLockExisting = await client.query(
      `SELECT * FROM bookings WHERE idempotency_key = $1`,
      [key]
    );
    if (postLockExisting.rows.length > 0) {
      const existingBooking = postLockExisting.rows[0];
      if (existingBooking.user_id !== req.user.id) {
        await client.query('ROLLBACK');
        return res.status(403).json({ error: 'Forbidden: idempotency key belongs to another user' });
      }
      await client.query('COMMIT');
      return res.status(200).json(existingBooking);
    }

    // Check hold expiry/status
    if (hold.status !== 'ACTIVE' || new Date(hold.expires_at) <= new Date()) {
      if (hold.status === 'ACTIVE') {
        await client.query(`UPDATE holds SET status = 'EXPIRED' WHERE id = $1`, [hold.id]);
        await client.query(
          `UPDATE events SET available_seats = available_seats + $1 WHERE id = $2`,
          [hold.seats_count, hold.event_id]
        );
        await client.query('COMMIT');
        return res.status(410).json({ error: 'Hold has expired' });
      }

      await client.query('ROLLBACK');
      if (hold.status === 'EXPIRED') {
        return res.status(410).json({ error: 'Hold has expired' });
      }
      return res.status(409).json({ error: `Hold cannot be confirmed (status: ${hold.status})` });
    }

    await client.query(`UPDATE holds SET status = 'CONFIRMED' WHERE id = $1`, [hold.id]);

    const insertRes = await client.query(
      `INSERT INTO bookings (hold_id, event_id, user_id, seats_count, idempotency_key, status)
       VALUES ($1, $2, $3, $4, $5, 'CONFIRMED')
       RETURNING *`,
      [hold.id, hold.event_id, req.user.id, hold.seats_count, key]
    );

    await client.query('COMMIT');
    broadcastInventoryChange({ action: 'booking_confirmed', eventId: hold.event_id });
    return res.status(201).json(insertRes.rows[0]);
  } catch (err) {
    destroyClient = pool.isTransientDbError(err);
    if (client && !destroyClient) {
      try {
        await client.query('ROLLBACK');
      } catch (_) {
        destroyClient = true;
      }
    }

    // G3: Handle unique constraint violation (23505) on idempotency_key race
    if (err.code === '23505') {
      try {
        const fallbackRes = await pool.resilientQuery(
          `SELECT * FROM bookings WHERE idempotency_key = $1`,
          [key]
        );
        if (fallbackRes.rows.length > 0) {
          const existingBooking = fallbackRes.rows[0];
          if (existingBooking.user_id !== req.user.id) {
            return res.status(403).json({ error: 'Forbidden: idempotency key belongs to another user' });
          }
          return res.status(200).json(existingBooking);
        }
      } catch (lookupErr) {
        console.error('Idempotency fallback lookup error:', lookupErr);
      }
    }

    console.error('Confirm booking error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    if (client) client.release(destroyClient);
  }
});

router.post('/:id/cancel', authenticateToken, async (req, res) => {
  const bookingId = req.params.id;
  if (!isUuid(bookingId)) {
    return res.status(400).json({ error: 'Invalid booking ID' });
  }

  let client;
  let destroyClient = false;
  try {
    client = await pool.beginResilientTransaction();

    const { rows } = await client.query(
      `SELECT * FROM bookings WHERE id = $1 FOR UPDATE`,
      [bookingId]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = rows[0];

    // G4: Ownership check
    if (booking.user_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Forbidden: you do not own this booking' });
    }

    if (booking.status !== 'CONFIRMED') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Booking is already cancelled' });
    }

    const updatedRes = await client.query(
      `UPDATE bookings SET status = 'CANCELLED' WHERE id = $1 RETURNING *`,
      [booking.id]
    );

    await client.query(
      `UPDATE events SET available_seats = available_seats + $1 WHERE id = $2`,
      [booking.seats_count, booking.event_id]
    );

    await client.query('COMMIT');
    broadcastInventoryChange({ action: 'booking_cancelled', eventId: booking.event_id });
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
    console.error('Cancel booking error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    if (client) client.release(destroyClient);
  }
});

router.get('/my', authenticateToken, async (req, res) => {
  try {
    const data = await pool.withResilientTransaction(async (client) => {
      await releaseExpiredHolds(client);

      const holdsRes = await client.query(
        `SELECT h.*, e.name AS event_name, e.venue AS event_venue, e.event_date, e.category, COALESCE(e.image_url, '') AS event_image_url, COALESCE(e.ticket_price, 0)::int AS ticket_price
         FROM holds h
         JOIN events e ON e.id = h.event_id
         WHERE h.user_id = $1
         ORDER BY h.created_at DESC`,
        [req.user.id]
      );

      const bookingsRes = await client.query(
        `SELECT b.*, e.name AS event_name, e.venue AS event_venue, e.event_date, e.category, COALESCE(e.image_url, '') AS event_image_url, COALESCE(e.ticket_price, 0)::int AS ticket_price
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.user_id = $1
         ORDER BY b.created_at DESC`,
        [req.user.id]
      );

      return {
        holds: holdsRes.rows,
        bookings: bookingsRes.rows,
      };
    });

    return res.status(200).json(data);
  } catch (err) {
    console.error('Get my bookings error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/transfer', authenticateToken, async (req, res) => {
  const bookingId = req.params.id;
  const recipientEmail = String(req.body?.recipient_email || '').trim().toLowerCase();

  if (!isUuid(bookingId)) {
    return res.status(400).json({ error: 'Invalid booking ID' });
  }
  if (!recipientEmail || !recipientEmail.includes('@')) {
    return res.status(400).json({ error: 'Valid recipient_email is required' });
  }

  let client;
  let destroyClient = false;
  try {
    client = await pool.beginResilientTransaction();

    const { rows } = await client.query(
      `SELECT * FROM bookings WHERE id = $1 FOR UPDATE`,
      [bookingId]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = rows[0];

    // G4: Strict ownership enforcement
    if (booking.user_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Forbidden: you do not own this booking' });
    }

    if (booking.status !== 'CONFIRMED') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Booking cannot be transferred (status: ${booking.status})` });
    }

    if (booking.checked_in_at) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Ticket has already been checked in and cannot be transferred' });
    }

    const userRes = await client.query(
      `SELECT id, name, email FROM users WHERE LOWER(email) = $1 LIMIT 1`,
      [recipientEmail]
    );
    if (userRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Recipient email is not registered on SeatLock' });
    }

    const recipient = userRes.rows[0];
    if (recipient.id === req.user.id) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Ticket is already owned by this account' });
    }

    const updatedRes = await client.query(
      `UPDATE bookings
       SET user_id = $2,
           transferred_from_user_id = $3,
           transferred_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [booking.id, recipient.id, req.user.id]
    );

    await client.query('COMMIT');
    broadcastInventoryChange({ action: 'booking_transferred', eventId: booking.event_id });
    return res.status(200).json({
      booking: updatedRes.rows[0],
      transferred_to: recipient,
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
    console.error('Transfer booking error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    if (client) client.release(destroyClient);
  }
});

router.post('/:id/checkin', authenticateToken, async (req, res) => {
  const bookingId = req.params.id;
  if (!isUuid(bookingId)) {
    return res.status(400).json({ error: 'Invalid booking ID (UUID required)' });
  }

  let client;
  let destroyClient = false;
  try {
    client = await pool.beginResilientTransaction();

    const { rows } = await client.query(
      `SELECT * FROM bookings WHERE id = $1 FOR UPDATE`,
      [bookingId]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking pass not found' });
    }

    const booking = rows[0];
    if (booking.status !== 'CONFIRMED') {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: 'Booking pass is CANCELLED and not valid for entry',
        gate_status: 'CANCELLED',
      });
    }

    if (booking.checked_in_at) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: 'Duplicate entry detected: ticket is already CHECKED IN',
        gate_status: 'CHECKED IN',
        checked_in_at: booking.checked_in_at,
      });
    }

    const updatedRes = await client.query(
      `UPDATE bookings
       SET checked_in_at = NOW(),
           checked_in_by = $2
       WHERE id = $1
       RETURNING *`,
      [booking.id, req.user.id]
    );

    await client.query('COMMIT');
    return res.status(200).json({
      gate_status: 'CHECKED IN',
      booking: updatedRes.rows[0],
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
    console.error('Check-in booking error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    if (client) client.release(destroyClient);
  }
});

router.get('/:id/verify', authenticateToken, async (req, res) => {
  const bookingId = req.params.id;
  if (!isUuid(bookingId)) {
    return res.status(400).json({ error: 'Invalid booking ID (UUID required)' });
  }

  try {
    const { rows } = await pool.resilientQuery(
      `SELECT
         b.id,
         b.event_id,
         e.name AS event_name,
         e.venue AS event_venue,
         e.event_date,
         b.seats_count,
         b.status,
         b.checked_in_at,
         b.idempotency_key,
         b.created_at,
         u.name AS holder_name,
         u.email AS holder_email
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       JOIN users u ON u.id = b.user_id
       WHERE b.id = $1`,
      [bookingId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Booking pass not found' });
    }

    const row = rows[0];
    const gateStatus =
      row.status !== 'CONFIRMED'
        ? 'CANCELLED'
        : row.checked_in_at
        ? 'CHECKED IN'
        : 'VALID FOR ENTRY';

    return res.status(200).json({
      valid: row.status === 'CONFIRMED',
      gate_status: gateStatus,
      booking: row,
    });
  } catch (err) {
    console.error('Verify booking error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
