CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID REFERENCES users(id),
  name VARCHAR(200) NOT NULL,
  city VARCHAR(80) NOT NULL DEFAULT '',
  venue VARCHAR(200) NOT NULL DEFAULT 'Main Auditorium',
  event_date TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  category VARCHAR(50) NOT NULL DEFAULT 'Concerts',
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  ticket_price INT NOT NULL DEFAULT 0 CHECK (ticket_price >= 0),
  total_capacity INT NOT NULL CHECK (total_capacity > 0),
  available_seats INT NOT NULL CHECK (available_seats >= 0 AND available_seats <= total_capacity),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS city VARCHAR(80) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS venue VARCHAR(200) NOT NULL DEFAULT 'Main Auditorium',
  ADD COLUMN IF NOT EXISTS event_date TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  ADD COLUMN IF NOT EXISTS category VARCHAR(50) NOT NULL DEFAULT 'Concerts',
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ticket_price INT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id),
  user_id UUID REFERENCES users(id),
  seats_count INT NOT NULL CHECK (seats_count > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CONFIRMED', 'CANCELLED', 'EXPIRED')),
  expires_at TIMESTAMPTZ NOT NULL,
  extended_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE holds
  ADD COLUMN IF NOT EXISTS extended_count INT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hold_id UUID UNIQUE REFERENCES holds(id),
  event_id UUID REFERENCES events(id),
  user_id UUID REFERENCES users(id),
  seats_count INT NOT NULL CHECK (seats_count > 0),
  idempotency_key VARCHAR(150) UNIQUE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'CANCELLED')),
  checked_in_at TIMESTAMPTZ DEFAULT NULL,
  checked_in_by UUID REFERENCES users(id),
  transferred_from_user_id UUID REFERENCES users(id),
  transferred_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS checked_in_by UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS transferred_from_user_id UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS transferred_at TIMESTAMPTZ DEFAULT NULL;

CREATE TABLE IF NOT EXISTS waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  desired_seats INT NOT NULL CHECK (desired_seats > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'WAITING' CHECK (status IN ('WAITING', 'CLAIMED', 'LEFT')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_waitlist_active_user_event
  ON waitlist (event_id, user_id)
  WHERE status = 'WAITING';

CREATE INDEX IF NOT EXISTS idx_holds_active_expires
  ON holds (expires_at)
  WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_holds_event_status
  ON holds (event_id, status);

CREATE INDEX IF NOT EXISTS idx_holds_user_created
  ON holds (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_event_status
  ON bookings (event_id, status);

CREATE INDEX IF NOT EXISTS idx_bookings_user_created
  ON bookings (user_id, created_at DESC);
