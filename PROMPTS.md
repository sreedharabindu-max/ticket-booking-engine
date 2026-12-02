# AI Prompts & Iteration Log

## Entry 1 - December 2, 2026 (Concurrency & Oversell Prevention - G1)
- **Prompt:** Asked Antigravity to build the `POST /api/holds` seat reservation endpoint in Express + PostgreSQL.
- **What AI Produced:** Initial suggestion used a standard `SELECT available_seats` query followed by an application-level `if (available_seats >= requested)` check before running `UPDATE`.
- **What Was Wrong:** Under high concurrency (e.g., 20 simultaneous requests for 5 seats), multiple transactions read the stale seat count simultaneously before any update commits, causing overselling and violating Guarantee G1.
- **What I Did Instead:** Rejected the application-level `if` check and enforced a single atomic conditional update inside a PostgreSQL transaction: `UPDATE events SET available_seats = available_seats - $1 WHERE id = $2 AND available_seats >= $1 RETURNING *`, rolling back with `409 Conflict` if `rowCount === 0`.
- **Commit:** `feat: implement atomic seat holds, expiry sweeper, and idempotent confirm`

## Entry 2 - December 2, 2026 (Idempotent Booking Confirmation Race - G3)
- **Prompt:** Asked Antigravity to implement `POST /api/bookings/confirm` with an `idempotency_key`.
- **What AI Produced:** Checked `SELECT * FROM bookings WHERE idempotency_key = $1` before inserting the booking, without handling concurrent duplicate requests arriving at the exact same millisecond.
- **What Was Wrong:** If two identical retry requests arrive simultaneously before the first commits, both pass the initial `SELECT` check and the second throws an unhandled `500 Internal Server Error` due to the `UNIQUE` constraint on `idempotency_key`.
- **What I Did Instead:** Added explicit handling for PostgreSQL unique violation error code `23505` inside the transaction block so that if a concurrent duplicate insert collides, it cleanly catches the conflict and returns the already-stored booking (`200 OK`) without creating a duplicate.
- **Commit:** `feat: implement atomic seat holds, expiry sweeper, and idempotent confirm`

## Entry 3 - December 2, 2026 (Hold Expiry Race Between Sweeper and Confirm - G2)
- **Prompt:** Asked Antigravity to combine the 5-second background expiry sweeper with lazy expiry-on-read during hold creation and confirmation.
- **What AI Produced:** Both the background sweeper and API routes queried expired holds with a normal `SELECT` before adding seats back to `events.available_seats`.
- **What Was Wrong:** If the background sweeper and a user request read the same expired hold at the same instant, both could mark it `EXPIRED` and add `seats_count` back twice, inflating `available_seats` above `total_capacity` (violating G5).
- **What I Did Instead:** Updated `releaseExpiredHolds` to lock candidate rows using `SELECT ... FROM holds WHERE status = 'ACTIVE' AND expires_at <= NOW() FOR UPDATE SKIP LOCKED` inside a transaction so each expired hold is processed strictly once.
- **Commit:** `feat: implement atomic seat holds, expiry sweeper, and idempotent confirm`

## Entry 4 - December 2, 2026 (Server-Side Owner Authorization - G4)
- **Prompt:** Asked Antigravity to add hold and booking cancellation routes (`POST /api/holds/:id/cancel` and `POST /api/bookings/:id/cancel`).
- **What AI Produced:** Filtered queries only by `id = $1` initially without locking the row before checking ownership.
- **What Was Wrong:** Relying on UI hiding or unlocked reads leaves room for unauthorized cancellation if another user sends a direct API request with someone else's hold/booking UUID.
- **What I Did Instead:** Locked the target row with `FOR UPDATE` inside the transaction and enforced a strict server-side check (`row.user_id !== req.user.id`), immediately rolling back and returning `403 Forbidden`.
- **Commit:** `feat: implement atomic seat holds, expiry sweeper, and idempotent confirm`

## Entry 5 - December 2, 2026 (Neon Cloud PostgreSQL SSL & Migration Order)
- **Prompt:** Configured `backend/src/db/pool.js` and `.env` to connect the backend to Neon cloud PostgreSQL.
- **What AI Produced:** Default connection string from Neon included `&channel_binding=require`, and running `npm start` before running `npm run migrate` caused the background sweeper to fail with `relation "holds" does not exist`.
- **What Was Wrong:** Node `pg` driver emitted SSL compatibility warnings with `channel_binding=require`, and starting the sweeper prior to schema migration threw unhandled relation errors.
- **What I Did Instead:** Cleaned the `DATABASE_URL` parameters to `?sslmode=require`, configured SSL in `pool.js`, and executed `npm run migrate` to initialize all tables and constraints before starting the server.
- **Commit:** `feat: setup postgres schema, migrations, and JWT auth`
