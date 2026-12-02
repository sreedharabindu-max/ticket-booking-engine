# Limited-Capacity Event Seat Booking System (SeatLock)

A production-ready, full-stack event seat booking system built with **Node.js + Express + raw `pg`** (no ORMs) and **React + Vite**. Designed to enforce strict concurrency, automatic hold expiry, idempotent confirmation, server-side authorization, and exact inventory reconciliation under high load.

---

## Project Structure

```text
event-seat-booking/
├── backend/
│   ├── package.json
│   ├── .env.example
│   ├── .env
│   ├── src/
│   │   ├── db/
│   │   │   ├── init.sql          # PostgreSQL schema & CHECK/UNIQUE constraints
│   │   │   ├── migrate.js        # Schema migration runner
│   │   │   └── pool.js           # pg Pool with cloud SSL support
│   │   ├── jobs/
│   │   │   └── sweeper.js        # 5-second background hold expiry sweeper
│   │   ├── middleware/
│   │   │   └── auth.js           # JWT Bearer authentication middleware
│   │   ├── routes/
│   │   │   ├── auth.js           # POST /api/auth/signup, /api/auth/login
│   │   │   ├── events.js         # POST /api/events, GET /api/events
│   │   │   ├── holds.js          # POST /api/holds, POST /api/holds/:id/cancel
│   │   │   └── bookings.js       # POST /api/bookings/confirm, /:id/cancel, GET /my
│   │   ├── utils/
│   │   │   └── expiry.js         # Transactional releaseExpiredHolds helper
│   │   └── server.js             # Express entrypoint + /api/health + sweeper
│   └── tests/
│       └── guarantees.test.js    # Automated G1, G3, G4, G5 verification suite
├── frontend/
│   ├── package.json
│   ├── .env.example
│   ├── .env
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── api.js
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       └── components/
│           ├── ActiveHoldModal.jsx
│           ├── AuthView.jsx
│           ├── CountdownTimer.jsx
│           ├── EventsDashboard.jsx
│           └── MyBookingsPage.jsx
└── README.md
```

---

## Architecture & PostgreSQL Guarantees (G1–G5)

Using raw `pg` transactions and row-level locking gives direct control over PostgreSQL concurrency primitives:

1. **G1 — No Oversell Under Load**
   - `events.available_seats` has a database-level `CHECK (available_seats >= 0 AND available_seats <= total_capacity)`.
   - `POST /api/holds` runs inside a `BEGIN ... COMMIT` transaction: it lazily releases expired holds for the target event, then executes a single atomic conditional update:
     ```sql
     UPDATE events
     SET available_seats = available_seats - $1
     WHERE id = $2 AND available_seats >= $1
     RETURNING *
     ```
   - PostgreSQL acquires a row-level lock on the event row for that update. If concurrent requests exhaust seats first, `rowCount === 0` triggers a `ROLLBACK` and returns `409 Conflict`.

2. **G2 — Holds Release Themselves**
   - `releaseExpiredHolds(client, eventId)` queries expired `'ACTIVE'` holds using `FOR UPDATE SKIP LOCKED` so concurrent sweepers and requests never block each other or double-restore seats, marks them `'EXPIRED'`, and adds `seats_count` back to `events.available_seats` in the same transaction.
   - Executed both by a 5-second background interval (`src/jobs/sweeper.js`) and lazily before `GET /api/events`, `POST /api/holds`, and `GET /api/bookings/my`.

3. **G3 — Idempotent Confirm**
   - `bookings.idempotency_key` has a `UNIQUE` constraint and `bookings.hold_id` has a `UNIQUE` constraint.
   - `POST /api/bookings/confirm` checks `idempotency_key` before and after acquiring `FOR UPDATE` on the hold row, and catches PostgreSQL unique-violation error `23505` as a fallback so concurrent duplicate confirmation requests always return the single stored booking without double-booking.

4. **G4 — Owners Only (Server-Side Authorization)**
   - `POST /api/holds/:id/cancel`, `POST /api/bookings/confirm`, and `POST /api/bookings/:id/cancel` lock the target row with `FOR UPDATE` and verify `row.user_id === req.user.id` from the verified JWT before mutating state, returning `403 Forbidden` otherwise.

5. **G5 — Exact Book Reconciliation**
   - Every seat-moving state transition (`hold`, `expire`, `cancel hold`, `confirm booking`, `cancel booking`) updates `holds`/`bookings` and `events.available_seats` within the same ACID transaction.
   - `GET /api/events` runs `releaseExpiredHolds` inside a transaction and computes `active_holds` and `confirmed_bookings` in a consistent snapshot, guaranteeing:
     `total_capacity === available_seats + active_holds + confirmed_bookings`.

---

## Environment Variables

### `backend/.env`
| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Express API port | `5000` |
| `DATABASE_URL` | PostgreSQL connection string (Neon, Render, or local Postgres) | `postgresql://user:pass@host:5432/dbname?sslmode=require` |
| `JWT_SECRET` | Secret key used to sign/verify JWTs | `super_secret_jwt_key_2026` |

### `frontend/.env`
| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Base URL of the backend API | `http://localhost:5000` |

---

## Local Setup, Migration, Run & Test Commands

### 1. Install Dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure Database & Run Migrations
Set `DATABASE_URL` in `backend/.env`, then run:
```bash
cd backend
npm run migrate
```

### 3. Start Backend & Frontend Servers
In terminal 1 (Backend on `http://localhost:5000`):
```bash
cd backend
npm start
```

In terminal 2 (Frontend on `http://localhost:5173`):
```bash
cd frontend
npm run dev
```

### 4. Run Automated Concurrency & Guarantees Tests
With the backend server running on `http://localhost:5000` and connected to PostgreSQL:
```bash
cd backend
npm test
```
