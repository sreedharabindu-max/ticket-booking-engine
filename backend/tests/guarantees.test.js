const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const BASE_URL = process.env.API_URL || 'http://localhost:5000';
const RUN_ID = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch (_) {
    data = null;
  }

  return { status: res.status, ok: res.ok, data };
}

async function signupUser(label) {
  const email = `${label}-${RUN_ID}@example.com`;
  const res = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      name: `User ${label}`,
      email,
      password: 'password123',
    },
  });
  assert.equal(res.status, 201, `Signup failed for ${email}: ${JSON.stringify(res.data)}`);
  return res.data;
}

async function fetchEvent(eventId) {
  const res = await request('/api/events');
  assert.equal(res.status, 200, 'GET /api/events failed');
  const event = res.data.find((e) => e.id === eventId);
  assert.ok(event, `Event ${eventId} not found in GET /api/events`);
  return event;
}

async function assertReconciled(eventId, expected = {}) {
  const ev = await fetchEvent(eventId);
  const sum = ev.available_seats + ev.active_holds + ev.confirmed_bookings;
  assert.equal(
    ev.total_capacity,
    sum,
    `Reconciliation mismatch for event ${eventId}: total=${ev.total_capacity}, available=${ev.available_seats}, active_holds=${ev.active_holds}, confirmed=${ev.confirmed_bookings}`
  );
  if (expected.available_seats !== undefined) {
    assert.equal(ev.available_seats, expected.available_seats, 'Unexpected available_seats');
  }
  if (expected.active_holds !== undefined) {
    assert.equal(ev.active_holds, expected.active_holds, 'Unexpected active_holds');
  }
  if (expected.confirmed_bookings !== undefined) {
    assert.equal(ev.confirmed_bookings, expected.confirmed_bookings, 'Unexpected confirmed_bookings');
  }
  return ev;
}

async function run() {
  console.log(`Running guarantees test suite against ${BASE_URL} (runId=${RUN_ID})...`);

  // Health check
  const health = await request('/api/health');
  assert.equal(
    health.status,
    200,
    `Server health check failed (${health.status}): ${JSON.stringify(health.data)}`
  );
  console.log('✓ Health check passed');

  // ---------------------------------------------------------------------------
  // 1. Concurrency Test (G1 — No Oversell Under Load)
  // ---------------------------------------------------------------------------
  const organizer = await signupUser('organizer');
  const g1EventRes = await request('/api/events', {
    method: 'POST',
    token: organizer.token,
    body: { name: `G1 Load Event ${RUN_ID}`, total_capacity: 5 },
  });
  assert.equal(g1EventRes.status, 201);
  const g1Event = g1EventRes.data;

  const users = await Promise.all(
    Array.from({ length: 20 }, (_, i) => signupUser(`g1-u${i + 1}`))
  );

  const holdResponses = await Promise.all(
    users.map((u) =>
      request('/api/holds', {
        method: 'POST',
        token: u.token,
        body: { event_id: g1Event.id, seats_count: 1 },
      })
    )
  );

  const succeeded = holdResponses.filter((r) => r.status === 201);
  const conflicted = holdResponses.filter((r) => r.status === 409);

  assert.equal(
    succeeded.length,
    5,
    `Expected exactly 5 holds to succeed (201), got ${succeeded.length}`
  );
  assert.equal(
    conflicted.length,
    15,
    `Expected exactly 15 holds to fail (409), got ${conflicted.length}`
  );

  await assertReconciled(g1Event.id, {
    available_seats: 0,
    active_holds: 5,
    confirmed_bookings: 0,
  });
  console.log('✓ Test 1 (G1 Concurrency): 5 succeeded, 15 failed (409), available_seats === 0');

  // ---------------------------------------------------------------------------
  // 2. Idempotency Test (G3 — Idempotent Confirm)
  // ---------------------------------------------------------------------------
  const userA = await signupUser('userA');
  const userB = await signupUser('userB');

  const g3EventRes = await request('/api/events', {
    method: 'POST',
    token: organizer.token,
    body: { name: `G3-G5 Event ${RUN_ID}`, total_capacity: 4 },
  });
  assert.equal(g3EventRes.status, 201);
  const testEvent = g3EventRes.data;

  const holdARes = await request('/api/holds', {
    method: 'POST',
    token: userA.token,
    body: { event_id: testEvent.id, seats_count: 2 },
  });
  assert.equal(holdARes.status, 201);
  const holdA = holdARes.data;

  const idempotencyKey = crypto.randomUUID();
  const [confirm1, confirm2] = await Promise.all([
    request('/api/bookings/confirm', {
      method: 'POST',
      token: userA.token,
      body: { hold_id: holdA.id, idempotency_key: idempotencyKey },
    }),
    request('/api/bookings/confirm', {
      method: 'POST',
      token: userA.token,
      body: { hold_id: holdA.id, idempotency_key: idempotencyKey },
    }),
  ]);

  assert.ok(
    [200, 201].includes(confirm1.status),
    `First concurrent confirm failed: ${confirm1.status} ${JSON.stringify(confirm1.data)}`
  );
  assert.ok(
    [200, 201].includes(confirm2.status),
    `Second concurrent confirm failed: ${confirm2.status} ${JSON.stringify(confirm2.data)}`
  );
  assert.equal(
    confirm1.data.id,
    confirm2.data.id,
    'Concurrent idempotent confirms returned different booking IDs'
  );

  const myBookingsRes = await request('/api/bookings/my', { token: userA.token });
  assert.equal(myBookingsRes.status, 200);
  const matchingBookings = myBookingsRes.data.bookings.filter(
    (b) => b.idempotency_key === idempotencyKey
  );
  assert.equal(matchingBookings.length, 1, 'Expected exactly 1 booking row for idempotency_key');
  console.log('✓ Test 2 (G3 Idempotency): Concurrent confirms returned same booking, 1 row created');

  // ---------------------------------------------------------------------------
  // 3. Owner Auth Test (G4 — Server-Side Authorization)
  // ---------------------------------------------------------------------------
  const holdA2Res = await request('/api/holds', {
    method: 'POST',
    token: userA.token,
    body: { event_id: testEvent.id, seats_count: 1 },
  });
  assert.equal(holdA2Res.status, 201);
  const holdA2 = holdA2Res.data;

  const hijackConfirm = await request('/api/bookings/confirm', {
    method: 'POST',
    token: userB.token,
    body: { hold_id: holdA2.id, idempotency_key: crypto.randomUUID() },
  });
  assert.equal(hijackConfirm.status, 403, 'Expected 403 when User B confirms User A hold');

  const hijackCancelHold = await request(`/api/holds/${holdA2.id}/cancel`, {
    method: 'POST',
    token: userB.token,
  });
  assert.equal(hijackCancelHold.status, 403, 'Expected 403 when User B cancels User A hold');

  const confirmA2 = await request('/api/bookings/confirm', {
    method: 'POST',
    token: userA.token,
    body: { hold_id: holdA2.id, idempotency_key: crypto.randomUUID() },
  });
  assert.equal(confirmA2.status, 201);
  const bookingA2 = confirmA2.data;

  const hijackCancelBooking = await request(`/api/bookings/${bookingA2.id}/cancel`, {
    method: 'POST',
    token: userB.token,
  });
  assert.equal(hijackCancelBooking.status, 403, 'Expected 403 when User B cancels User A booking');
  console.log('✓ Test 3 (G4 Owner Auth): Unauthorized confirm/cancel attempts blocked with 403');

  // ---------------------------------------------------------------------------
  // 4. Reconciliation Test (G5 — Exact Book Reconciliation)
  // ---------------------------------------------------------------------------
  // Currently testEvent (capacity 4) has bookingA (2) + bookingA2 (1) = 3 confirmed, 1 available
  await assertReconciled(testEvent.id, {
    available_seats: 1,
    active_holds: 0,
    confirmed_bookings: 3,
  });

  // Create a 1-seat hold and verify reconciliation
  const holdA3Res = await request('/api/holds', {
    method: 'POST',
    token: userA.token,
    body: { event_id: testEvent.id, seats_count: 1 },
  });
  assert.equal(holdA3Res.status, 201);
  await assertReconciled(testEvent.id, {
    available_seats: 0,
    active_holds: 1,
    confirmed_bookings: 3,
  });

  // Cancel that hold and verify seats return
  const cancelHoldA3 = await request(`/api/holds/${holdA3Res.data.id}/cancel`, {
    method: 'POST',
    token: userA.token,
  });
  assert.equal(cancelHoldA3.status, 200);
  await assertReconciled(testEvent.id, {
    available_seats: 1,
    active_holds: 0,
    confirmed_bookings: 3,
  });

  // Cancel bookingA2 (1 seat) and verify reconciliation
  const cancelBookingA2 = await request(`/api/bookings/${bookingA2.id}/cancel`, {
    method: 'POST',
    token: userA.token,
  });
  assert.equal(cancelBookingA2.status, 200);
  await assertReconciled(testEvent.id, {
    available_seats: 2,
    active_holds: 0,
    confirmed_bookings: 2,
  });
  console.log('✓ Test 4 (G5 Reconciliation): total_capacity === available + active_holds + confirmed across all transitions');

  console.log('\nAll guarantee tests passed!');
}

run().catch((err) => {
  console.error('\nTest suite failed:', err);
  process.exit(1);
});
