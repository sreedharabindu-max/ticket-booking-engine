# SeatLock — Limited-Capacity Event Seat Booking System

A production-grade, full-stack event ticketing platform built with **Node.js + Express + raw `pg` PostgreSQL** (no ORMs) and **React + Vite**, designed to enforce strict concurrency serialization, automatic hold expiry, idempotent checkout, server-side ownership enforcement, and exact inventory reconciliation under load.

- **Live Deployed Web App:** https://ticket-booking-engine-1.onrender.com/
- **Live Backend API:** https://ticket-booking-engine-t9pj.onrender.com/ (`GET /api/health`)

---

## Key Platform Capabilities

- **Concurrency-Safe Reservation Flow:** Reserve seats for 120 seconds (`POST /api/holds`) with a live `MM:SS` countdown ring, one-time `+60s` hold extension (unlocked under 30 seconds remaining), payment method selector (`Instant Lock`, `UPI / QR`, `Card`), promo codes (`SEATLOCK20`, `FIRST100`, `SEAT10`), and idempotent confirmation (`POST /api/bookings/confirm`).
- **Interactive Discovery & Themes:** Deep Obsidian (`#090D16`) + Aurora Emerald (`#10B981`) + Neon Cyan (`#06B6D4`) dark glassmorphic UI with persistent **Dark / Light (Mint-Sky)** mode toggle, smart city (`Hyderabad`, `Bengaluru`, `Mumbai`, `Delhi`) & category (`Music`, `Technology`, `Sports`, `Comedy`, `Arts & Design`, `General`) filters, high-definition keyword-matched event cover photography, wishlist bookmarks, priority waitlist with live reopen banners, and `?event=<uuid>` shareable deep links.
- **Interactive Theater Seat Grid & Boarding-Pass E-Tickets:** Selectable `Rows A–H` seat map + `- / +` stepper, QR E-Ticket Pass modal (`Print`, `Save Pass`, `Add to Calendar (.ics)`), G4 ownership-verified Ticket Transfer by email (`POST /api/bookings/:id/transfer`), and atomic booking cancellation (`POST /api/bookings/:id/cancel`).
- **Organizer Studio & Live Gate / Stress Tester:** Publish ticketed events with pricing tiers and optional Cover Image URL, inspect live sales/revenue metrics with **Export Bookings (CSV)**, verify gate passes (`VALID FOR ENTRY` / `CHECKED IN` / `CANCELLED`) with duplicate scan protection (`POST /api/bookings/:id/checkin`), and run 10x concurrent hold race & G3 retry simulations right inside the UI.

---

## Project Structure

```text
event-seat-booking/
├── backend/
│   ├── package.json
│   ├── .env.example
│   ├── src/
│   │   ├── db/
│   │   │   ├── init.sql          # PostgreSQL schema, CHECK/UNIQUE constraints & indexes
│   │   │   ├── migrate.js        # Schema migration runner
│   │   │   ├── pool.js           # pg Pool with resilient retry & SSL support
│   │   │   └── seed.js           # Idempotent startup catalog seeding across cities/categories
│   │   ├── jobs/
│   │   │   └── sweeper.js        # 5-second background hold expiry sweeper
│   │   ├── middleware/
│   │   │   └── auth.js           # JWT Bearer authentication middleware
│   │   ├── routes/
│   │   │   ├── auth.js           # POST /api/auth/signup, /login, /google
│   │   │   ├── events.js         # /events CRUD, SSE /stream, /analytics, /ledger, /bookings, /waitlist
│   │   │   ├── holds.js          # POST /api/holds, /:id/extend (1-time), /:id/cancel
│   │   │   └── bookings.js       # /confirm, /:id/cancel, /:id/transfer, /:id/checkin, /:id/verify, /my
│   │   ├── utils/
│   │   │   ├── eventsBus.js      # Server-Sent Events (SSE) broadcaster
│   │   │   └── expiry.js         # Transactional releaseExpiredHolds helper
│   │   └── server.js             # Express entrypoint + ensureSchema() + /api/health + sweeper
│   └── tests/
│       └── guarantees.test.js    # Automated G1, G3, G4, G5 verification suite
├── frontend/
│   ├── package.json
│   ├── .env.example
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── api.js
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       ├── utils/
│       │   ├── dateFormat.js     # Local date/time formatting, share URLs & .ics generator
│       │   ├── eventImages.js    # Multi-tier precision event photography resolver + fallbacks
│       │   └── eventMetadata.js  # City/category inference & benchmark event sorting helpers
│       └── components/
│           ├── ActiveHoldModal.jsx
│           ├── AuthPage.jsx
│           ├── ConcurrencyTesterDrawer.jsx
│           ├── CountdownTimer.jsx
│           ├── EventCoverImg.jsx
│           ├── EventDetailsModal.jsx
│           ├── EventLedgerModal.jsx
│           ├── EventsDashboard.jsx
│           ├── Icons.jsx
│           ├── LandingPage.jsx
│           ├── ModalErrorBoundary.jsx
│           ├── MyBookingsPage.jsx
│           ├── OrganizerPortal.jsx
│           └── TicketModal.jsx
├── PROMPTS.md
└── README.md
```

---

## Architecture & PostgreSQL Guarantees (G1–G5)

Using raw `pg` transactions and row-level locking ensures direct control over PostgreSQL concurrency primitives:

1. **G1 — Atomic Row-Level Holds (No Overselling Under Load)**
   - `events.available_seats` enforces `CHECK (available_seats >= 0 AND available_seats <= total_capacity)`.
   - `POST /api/holds` runs inside a `BEGIN ... COMMIT` transaction: lazily expires elapsed holds, then executes:
     ```sql
     UPDATE events
     SET available_seats = available_seats - $1
     WHERE id = $2 AND available_seats >= $1
     RETURNING *
     ```
   - Concurrent contenders serialize on the PostgreSQL row lock; losing requests get `rowCount === 0`, roll back cleanly, and return `409 Conflict`.

2. **G2 — 120s Hold Auto-Expiry & One-Time `+60s` Extension**
   - `releaseExpiredHolds(client, eventId)` selects overdue `'ACTIVE'` holds using `FOR UPDATE SKIP LOCKED` so concurrent sweepers and reads never double-restore seats, marks them `'EXPIRED'`, and restores `seats_count` atomically.
   - Executed by the 5-second background interval (`src/jobs/sweeper.js`) and lazily before event/hold/booking reads.
   - `POST /api/holds/:id/extend` allows at most one `+60s` extension (`extended_count < 1`, capped via `LEAST(created_at + INTERVAL '3 minutes', expires_at + INTERVAL '1 minute')`), enforced via row lock.

3. **G3 — Idempotent Booking Confirmation**
   - `bookings.idempotency_key` and `bookings.hold_id` enforce database `UNIQUE` constraints.
   - `POST /api/bookings/confirm` verifies `idempotency_key` before and after acquiring `FOR UPDATE` on the hold row, catching PostgreSQL `23505` collisions so network retries always return the single original booking (`200 OK`).

4. **G4 — Server-Side Ownership Enforcement**
   - `POST /api/holds/:id/cancel`, `POST /api/holds/:id/extend`, `POST /api/bookings/confirm`, `POST /api/bookings/:id/cancel`, and `POST /api/bookings/:id/transfer` lock the target row `FOR UPDATE` and check `row.user_id === req.user.id` from the JWT before mutating state (`403 Forbidden` otherwise).

5. **G5 — Exact Global Inventory Reconciliation**
   - Every seat-moving state transition updates holds/bookings and `events.available_seats` in the same ACID transaction.
   - Snapshot queries guarantee `total_capacity === available_seats + active_holds + confirmed_bookings` across all events at all times, displayed live with `Reconciled ✓` badges and `/api/events/:id/ledger`.

---

## Environment Variables

### `backend/.env`
| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Express API port | `5000` |
| `DATABASE_URL` | PostgreSQL connection string (Neon / Render / local) | `postgresql://user:pass@host:5432/dbname?sslmode=require` |
| `JWT_SECRET` | Secret key used to sign/verify JWT tokens | `super_secret_jwt_key_2026` |

### `frontend/.env`
| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Base URL of the backend API | `http://localhost:5000` |

---

## Local Setup, Run & Verification

### 1. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Database & Run Migrations
Set `DATABASE_URL` in `backend/.env`, then run:
```bash
cd backend
npm run migrate
```

### 3. Start Backend & Frontend Servers
Terminal 1 (Backend on `http://localhost:5000`):
```bash
cd backend
npm start
```

Terminal 2 (Frontend on `http://localhost:5173`):
```bash
cd frontend
npm run dev
```

### 4. Run Backend G1–G5 Guarantee Tests & Production Build
With the backend running (or passing `API_URL=https://ticket-booking-engine-t9pj.onrender.com`):
```bash
cd backend
npm test
```

Verify the frontend production bundle:
```bash
cd frontend
npm run build
```
