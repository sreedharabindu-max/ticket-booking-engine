/**
 * Releases expired ACTIVE holds within an active PostgreSQL transaction.
 * Uses FOR UPDATE SKIP LOCKED so concurrent transactions never block or double-release.
 *
 * @param {import('pg').PoolClient} client - Active transaction client
 * @param {string|null} eventId - Optional event UUID to scope release
 * @returns {Promise<{ releasedCount: number, restoredSeats: number }>}
 */
async function releaseExpiredHolds(client, eventId = null) {
  const params = [];
  let query = `
    SELECT id, event_id, seats_count
    FROM holds
    WHERE status = 'ACTIVE'
      AND expires_at <= NOW()
  `;

  if (eventId) {
    params.push(eventId);
    query += ` AND event_id = $1`;
  }

  query += ` ORDER BY event_id, id FOR UPDATE SKIP LOCKED`;

  const { rows: expiredHolds } = await client.query(query, params);

  if (expiredHolds.length === 0) {
    return { releasedCount: 0, restoredSeats: 0 };
  }

  const holdIds = [];
  const seatsByEvent = new Map();
  let restoredSeats = 0;

  for (const hold of expiredHolds) {
    holdIds.push(hold.id);
    restoredSeats += hold.seats_count;
    seatsByEvent.set(
      hold.event_id,
      (seatsByEvent.get(hold.event_id) || 0) + hold.seats_count
    );
  }

  await client.query(
    `UPDATE holds SET status = 'EXPIRED' WHERE id = ANY($1::uuid[])`,
    [holdIds]
  );

  // Restore seats in deterministic event_id order to prevent lock-order deadlocks
  const sortedEvents = Array.from(seatsByEvent.entries()).sort(([a], [b]) =>
    a.localeCompare(b)
  );

  for (const [evId, seats] of sortedEvents) {
    await client.query(
      `UPDATE events SET available_seats = available_seats + $1 WHERE id = $2`,
      [seats, evId]
    );
  }

  return {
    releasedCount: expiredHolds.length,
    restoredSeats,
  };
}

module.exports = { releaseExpiredHolds };
