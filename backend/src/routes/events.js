const express = require('express');
const { validate: isUuid } = require('uuid');
const pool = require('../db/pool');
const authenticateToken = require('../middleware/auth');
const { releaseExpiredHolds } = require('../utils/expiry');
const { addClient, removeClient, broadcastInventoryChange, getClientCount } = require('../utils/eventsBus');

const router = express.Router();

function inferCategory(name = '', explicitCategory) {
  const allowed = new Set([
    'Music',
    'Technology',
    'Sports',
    'Comedy',
    'Arts & Design',
    'General',
    'Concerts',
    'Workshops',
    'College Events',
    'Festivals',
  ]);
  if (explicitCategory && allowed.has(explicitCategory)) {
    return explicitCategory;
  }
  const lower = String(name).toLowerCase();
  if (/(music|symphony|concert|jazz|acoustic|electronic|indie|soundscape)/.test(lower)) return 'Music';
  if (/(tech|\bai\b|systems|cloud|fintech|summit|\bconf\b|workshop|hack|code|\bdev\b)/.test(lower)) return 'Technology';
  if (/(sport|t20|cricket|football|\bcup\b|marathon|arena|match)/.test(lower)) return 'Sports';
  if (/(comedy|stand-up|standup|improv|gala)/.test(lower)) return 'Comedy';
  if (/(\bart\b|\barts\b|design|sculpture|expo|gallery|exhibition)/.test(lower)) return 'Arts & Design';
  return 'General';
}

router.get('/analytics', async (req, res) => {
  try {
    const data = await pool.withResilientTransaction(async (client) => {
      await releaseExpiredHolds(client);

      const summaryRes = await client.query(`
        SELECT
          (SELECT COUNT(*)::int FROM users) AS total_users,
          (SELECT COUNT(*)::int FROM events) AS total_events,
          COALESCE((SELECT SUM(total_capacity) FROM events), 0)::int AS total_capacity,
          COALESCE((SELECT SUM(available_seats) FROM events), 0)::int AS available_seats,
          COALESCE((SELECT SUM(seats_count) FROM holds WHERE status = 'ACTIVE' AND expires_at > NOW()), 0)::int AS active_holds,
          COALESCE((SELECT SUM(seats_count) FROM holds WHERE status = 'EXPIRED'), 0)::int AS expired_holds,
          COALESCE((SELECT SUM(seats_count) FROM bookings WHERE status = 'CONFIRMED'), 0)::int AS confirmed_bookings,
          COALESCE((SELECT COUNT(*)::int FROM waitlist WHERE status = 'WAITING'), 0)::int AS waiting_users
      `);

      return {
        ...summaryRes.rows[0],
        sse_clients: getClientCount(),
      };
    });

    return res.status(200).json(data);
  } catch (err) {
    console.error('Analytics error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/waitlist/my', authenticateToken, async (req, res) => {
  try {
    const { rows } = await pool.resilientQuery(
      `SELECT
         w.id,
         w.event_id,
         w.desired_seats,
         w.status,
         w.created_at,
         e.name AS event_name,
         e.available_seats,
         e.total_capacity
       FROM waitlist w
       JOIN events e ON e.id = w.event_id
       WHERE w.user_id = $1 AND w.status = 'WAITING'
       ORDER BY w.created_at DESC`,
      [req.user.id]
    );
    return res.status(200).json(rows);
  } catch (err) {
    console.error('Get waitlist error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`retry: 3000\nevent: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  addClient(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch (_) {
      clearInterval(heartbeat);
      removeClient(res);
    }
  }, 25000);
  if (typeof heartbeat.unref === 'function') {
    heartbeat.unref();
  }

  req.on('close', () => {
    clearInterval(heartbeat);
    removeClient(res);
  });
});

function inferCity(name = '', venue = '', explicitCity) {
  if (typeof explicitCity === 'string' && explicitCity.trim()) {
    return explicitCity.trim().slice(0, 80);
  }
  const hay = `${venue} ${name}`.toLowerCase();
  if (/(hyderabad|shilpakala|hicc|deccan|gachibowli)/.test(hay)) return 'Hyderabad';
  if (/(bengaluru|bangalore|palace grounds|chowdiah)/.test(hay)) return 'Bengaluru';
  if (/(mumbai|ncpa|jio world|bandra)/.test(hay)) return 'Mumbai';
  if (/(delhi|arun jaitley|india habitat)/.test(hay)) return 'Delhi';
  return '';
}

router.post('/', authenticateToken, async (req, res) => {
  const { name, total_capacity, city, venue, event_date, category, description, ticket_price, image_url } = req.body || {};

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Event name is required' });
  }

  const capacity = Number(total_capacity);
  if (!Number.isInteger(capacity) || capacity <= 0) {
    return res.status(400).json({ error: 'total_capacity must be a positive integer' });
  }

  const price = ticket_price !== undefined ? Number(ticket_price) : 0;
  if (!Number.isInteger(price) || price < 0) {
    return res.status(400).json({ error: 'ticket_price must be a non-negative integer' });
  }

  const cleanVenue =
    typeof venue === 'string' && venue.trim() ? venue.trim().slice(0, 200) : 'Main Auditorium';
  const cleanCity = inferCity(name, cleanVenue, city);
  const cleanCategory = inferCategory(name, category);
  const cleanDescription =
    typeof description === 'string' ? description.trim().slice(0, 1000) : '';
  const cleanImageUrl =
    typeof image_url === 'string' && /^https?:\/\//i.test(image_url.trim())
      ? image_url.trim().slice(0, 500)
      : '';
  let parsedDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  if (event_date) {
    const candidate = new Date(event_date);
    if (!Number.isNaN(candidate.getTime())) {
      parsedDate = candidate;
    }
  }

  try {
    const { rows } = await pool.resilientQuery(
      `INSERT INTO events (organizer_id, name, city, venue, event_date, category, description, image_url, ticket_price, total_capacity, available_seats)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
       RETURNING id, organizer_id, name, COALESCE(city, '') AS city, venue, event_date, category, description, COALESCE(image_url, '') AS image_url, ticket_price, total_capacity, available_seats, created_at`,
      [req.user.id, name.trim(), cleanCity, cleanVenue, parsedDate.toISOString(), cleanCategory, cleanDescription, cleanImageUrl, price, capacity]
    );

    const created = {
      ...rows[0],
      organizer_name: req.user.name || req.user.email,
      active_holds: 0,
      confirmed_bookings: 0,
    };

    broadcastInventoryChange({ action: 'event_created', eventId: created.id });
    return res.status(201).json(created);
  } catch (err) {
    console.error('Create event error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/', async (req, res) => {
  try {
    const rows = await pool.withResilientTransaction(async (client) => {
      await releaseExpiredHolds(client);

      const { rows: eventRows } = await client.query(`
        SELECT
          e.id,
          e.organizer_id,
          COALESCE(u.name, 'Organizer') AS organizer_name,
          e.name,
          COALESCE(e.city, '') AS city,
          e.venue,
          e.event_date,
          e.category,
          e.description,
          COALESCE(e.image_url, '') AS image_url,
          COALESCE(e.ticket_price, 0)::int AS ticket_price,
          e.total_capacity,
          e.available_seats,
          e.created_at,
          COALESCE((
            SELECT SUM(h.seats_count)
            FROM holds h
            WHERE h.event_id = e.id
              AND h.status = 'ACTIVE'
              AND h.expires_at > NOW()
          ), 0)::int AS active_holds,
          COALESCE((
            SELECT SUM(b.seats_count)
            FROM bookings b
            WHERE b.event_id = e.id
              AND b.status = 'CONFIRMED'
          ), 0)::int AS confirmed_bookings
        FROM events e
        LEFT JOIN users u ON u.id = e.organizer_id
        ORDER BY e.created_at DESC
      `);

      return eventRows;
    });

    return res.status(200).json(rows);
  } catch (err) {
    console.error('List events error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/ledger', async (req, res) => {
  const eventId = req.params.id;
  if (!isUuid(eventId)) {
    return res.status(400).json({ error: 'Invalid event ID' });
  }

  try {
    const ledger = await pool.withResilientTransaction(async (client) => {
      await releaseExpiredHolds(client, eventId);

      const eventRes = await client.query(
        `SELECT
          e.id,
          e.name,
          e.total_capacity,
          e.available_seats,
          e.created_at,
          COALESCE((SELECT SUM(seats_count) FROM holds WHERE event_id = e.id AND status = 'ACTIVE' AND expires_at > NOW()), 0)::int AS active_holds,
          COALESCE((SELECT SUM(seats_count) FROM holds WHERE event_id = e.id AND status = 'EXPIRED'), 0)::int AS expired_holds,
          COALESCE((SELECT SUM(seats_count) FROM holds WHERE event_id = e.id AND status = 'CANCELLED'), 0)::int AS cancelled_holds,
          COALESCE((SELECT SUM(seats_count) FROM bookings WHERE event_id = e.id AND status = 'CONFIRMED'), 0)::int AS confirmed_bookings,
          COALESCE((SELECT SUM(seats_count) FROM bookings WHERE event_id = e.id AND status = 'CANCELLED'), 0)::int AS cancelled_bookings
        FROM events e
        WHERE e.id = $1`,
        [eventId]
      );

      if (eventRes.rows.length === 0) {
        return null;
      }

      const activityRes = await client.query(
        `SELECT * FROM (
          SELECT
            h.id,
            'HOLD' AS kind,
            h.status,
            h.seats_count,
            u.name AS actor_name,
            h.created_at AS timestamp
          FROM holds h
          LEFT JOIN users u ON u.id = h.user_id
          WHERE h.event_id = $1

          UNION ALL

          SELECT
            b.id,
            'BOOKING' AS kind,
            b.status,
            b.seats_count,
            u.name AS actor_name,
            b.created_at AS timestamp
          FROM bookings b
          LEFT JOIN users u ON u.id = b.user_id
          WHERE b.event_id = $1
        ) combined
        ORDER BY timestamp DESC
        LIMIT 25`,
        [eventId]
      );

      const ev = eventRes.rows[0];
      return {
        event: {
          ...ev,
          is_reconciled:
            ev.total_capacity ===
            ev.available_seats + ev.active_holds + ev.confirmed_bookings,
        },
        activity: activityRes.rows,
      };
    });

    if (!ledger) {
      return res.status(404).json({ error: 'Event not found' });
    }

    return res.status(200).json(ledger);
  } catch (err) {
    console.error('Event ledger error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/bookings', authenticateToken, async (req, res) => {
  const eventId = req.params.id;
  if (!isUuid(eventId)) {
    return res.status(400).json({ error: 'Invalid event ID' });
  }

  try {
    const data = await pool.withResilientTransaction(async (client) => {
      await releaseExpiredHolds(client, eventId);

      const evRes = await client.query(
        `SELECT id, organizer_id, name, venue, event_date, COALESCE(ticket_price, 0)::int AS ticket_price, total_capacity, available_seats
         FROM events WHERE id = $1`,
        [eventId]
      );
      if (evRes.rows.length === 0) return null;

      const ev = evRes.rows[0];
      const isOrganizer = ev.organizer_id === req.user.id;

      const holdsRes = await client.query(
        `SELECT COALESCE(SUM(seats_count), 0)::int AS active_holds
         FROM holds WHERE event_id = $1 AND status = 'ACTIVE' AND expires_at > NOW()`,
        [eventId]
      );

      const bookingsRes = await client.query(
        `SELECT b.id, b.hold_id, b.seats_count, b.status, b.checked_in_at, b.transferred_at, b.created_at,
                u.name AS attendee_name, u.email AS attendee_email
         FROM bookings b
         LEFT JOIN users u ON u.id = b.user_id
         WHERE b.event_id = $1
         ORDER BY b.created_at DESC`,
        [eventId]
      );

      const rows = bookingsRes.rows.map((r) => ({
        ...r,
        attendee_email: isOrganizer ? r.attendee_email : undefined,
      }));

      const confirmedSeats = rows
        .filter((r) => r.status === 'CONFIRMED')
        .reduce((s, r) => s + Number(r.seats_count || 0), 0);
      const cancelledSeats = rows
        .filter((r) => r.status === 'CANCELLED')
        .reduce((s, r) => s + Number(r.seats_count || 0), 0);
      const checkedInSeats = rows
        .filter((r) => r.status === 'CONFIRMED' && r.checked_in_at)
        .reduce((s, r) => s + Number(r.seats_count || 0), 0);

      return {
        event: ev,
        stats: {
          total_capacity: ev.total_capacity,
          available_seats: ev.available_seats,
          active_holds: holdsRes.rows[0]?.active_holds || 0,
          confirmed_seats: confirmedSeats,
          cancelled_seats: cancelledSeats,
          checked_in_seats: checkedInSeats,
          gross_revenue: confirmedSeats * Number(ev.ticket_price || 0),
        },
        bookings: rows,
      };
    });

    if (!data) {
      return res.status(404).json({ error: 'Event not found' });
    }
    return res.status(200).json(data);
  } catch (err) {
    console.error('Get event bookings error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/waitlist', authenticateToken, async (req, res) => {
  const eventId = req.params.id;
  if (!isUuid(eventId)) {
    return res.status(400).json({ error: 'Invalid event ID' });
  }

  const desiredSeats = Number(req.body?.desired_seats || 1);
  if (!Number.isInteger(desiredSeats) || desiredSeats < 1) {
    return res.status(400).json({ error: 'desired_seats must be a positive integer' });
  }

  try {
    const evRes = await pool.resilientQuery(
      `SELECT id, name, total_capacity FROM events WHERE id = $1`,
      [eventId]
    );
    if (evRes.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }
    if (desiredSeats > evRes.rows[0].total_capacity) {
      return res.status(400).json({ error: 'desired_seats exceeds event total capacity' });
    }

    const existing = await pool.resilientQuery(
      `SELECT * FROM waitlist WHERE event_id = $1 AND user_id = $2 AND status = 'WAITING'`,
      [eventId, req.user.id]
    );

    if (existing.rows.length > 0) {
      const updated = await pool.resilientQuery(
        `UPDATE waitlist SET desired_seats = $1 WHERE id = $2 RETURNING *`,
        [desiredSeats, existing.rows[0].id]
      );
      return res.status(200).json(updated.rows[0]);
    }

    const inserted = await pool.resilientQuery(
      `INSERT INTO waitlist (event_id, user_id, desired_seats, status)
       VALUES ($1, $2, $3, 'WAITING')
       RETURNING *`,
      [eventId, req.user.id, desiredSeats]
    );

    broadcastInventoryChange({ action: 'waitlist_joined', eventId });
    return res.status(201).json(inserted.rows[0]);
  } catch (err) {
    console.error('Join waitlist error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id/waitlist', authenticateToken, async (req, res) => {
  const eventId = req.params.id;
  if (!isUuid(eventId)) {
    return res.status(400).json({ error: 'Invalid event ID' });
  }

  try {
    const statusTarget = req.query.claimed === 'true' ? 'CLAIMED' : 'LEFT';
    const { rows } = await pool.resilientQuery(
      `UPDATE waitlist
       SET status = $1
       WHERE event_id = $2 AND user_id = $3 AND status = 'WAITING'
       RETURNING *`,
      [statusTarget, eventId, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Active waitlist entry not found' });
    }

    broadcastInventoryChange({ action: 'waitlist_updated', eventId });
    return res.status(200).json(rows[0]);
  } catch (err) {
    console.error('Leave waitlist error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
