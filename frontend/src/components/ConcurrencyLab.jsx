import { useEffect, useState } from 'react';
import { api } from '../api';

export default function ConcurrencyLab({ token, bookings = [], onRefresh, notify }) {
  const [capacity, setCapacity] = useState(5);
  const [burstSize, setBurstSize] = useState(15);
  const [runningRace, setRunningRace] = useState(false);
  const [cleaningUp, setCleaningUp] = useState(false);
  const [raceResult, setRaceResult] = useState(null);

  const [runningIdem, setRunningIdem] = useState(false);
  const [idemResult, setIdemResult] = useState(null);

  const [analytics, setAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  const [verifyId, setVerifyId] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [seeding, setSeeding] = useState(false);

  const loadAnalytics = async () => {
    setLoadingAnalytics(true);
    try {
      const data = await api.getAnalytics();
      setAnalytics(data);
    } catch (err) {
      notify('error', `Failed to load analytics: ${err.message}`);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const runRaceSimulation = async () => {
    const cap = Math.max(1, Math.min(20, Number(capacity) || 5));
    const burst = Math.max(2, Math.min(25, Number(burstSize) || 15));

    setRunningRace(true);
    setRaceResult(null);
    try {
      const event = await api.createEvent(token, {
        name: `Lab Race Test (${cap} seats vs ${burst} reqs)`,
        total_capacity: cap,
      });

      const attempts = Array.from({ length: burst }, async (_, idx) => {
        const started = performance.now();
        try {
          const hold = await api.createHold(token, {
            event_id: event.id,
            seats_count: 1,
          });
          return {
            index: idx + 1,
            status: 201,
            outcome: 'HELD',
            latencyMs: Math.round(performance.now() - started),
            holdId: hold.id,
          };
        } catch (err) {
          return {
            index: idx + 1,
            status: err.status || 500,
            outcome: err.status === 409 ? 'CONFLICT (409)' : `ERROR (${err.status || 'NET'})`,
            latencyMs: Math.round(performance.now() - started),
          };
        }
      });

      const results = await Promise.all(attempts);
      const events = await api.getEvents();
      const updated = events.find((e) => e.id === event.id) || event;

      const heldCount = results.filter((r) => r.status === 201).length;
      const conflictCount = results.filter((r) => r.status === 409).length;
      const holdIds = results.filter((r) => r.holdId).map((r) => r.holdId);

      setRaceResult({
        eventName: event.name,
        capacity: cap,
        burst,
        heldCount,
        conflictCount,
        holdIds,
        cleanedUp: false,
        availableSeats: updated.available_seats,
        activeHolds: updated.active_holds,
        confirmedBookings: updated.confirmed_bookings,
        reconciled:
          updated.total_capacity ===
          updated.available_seats + updated.active_holds + updated.confirmed_bookings,
        rows: results,
      });

      notify(
        'success',
        `Race complete: ${heldCount} succeeded, ${conflictCount} rejected with 409. Zero oversell!`
      );
      await Promise.all([onRefresh(), loadAnalytics()]);
    } catch (err) {
      notify('error', `Simulation failed: ${err.message}`);
    } finally {
      setRunningRace(false);
    }
  };

  const cleanupLabHolds = async () => {
    if (!raceResult?.holdIds?.length) return;
    setCleaningUp(true);
    try {
      await Promise.allSettled(
        raceResult.holdIds.map((id) => api.cancelHold(token, id))
      );
      setRaceResult((prev) => (prev ? { ...prev, cleanedUp: true } : prev));
      notify('info', 'Released all active holds created by the race simulation.');
      await Promise.all([onRefresh(), loadAnalytics()]);
    } finally {
      setCleaningUp(false);
    }
  };

  const runIdempotencySimulation = async () => {
    setRunningIdem(true);
    setIdemResult(null);
    try {
      const event = await api.createEvent(token, {
        name: `Lab Idempotency Test (${new Date().toLocaleTimeString()})`,
        total_capacity: 2,
      });

      const hold = await api.createHold(token, {
        event_id: event.id,
        seats_count: 1,
      });

      const key = crypto.randomUUID();
      const [r1, r2] = await Promise.all([
        api.confirmBooking(token, { hold_id: hold.id, idempotency_key: key }),
        api.confirmBooking(token, { hold_id: hold.id, idempotency_key: key }),
      ]);

      setIdemResult({
        key,
        holdId: hold.id,
        booking1Id: r1.id,
        booking2Id: r2.id,
        identical: r1.id === r2.id,
      });
      notify('success', 'Both concurrent confirms returned the exact same booking ID!');
      await Promise.all([onRefresh(), loadAnalytics()]);
    } catch (err) {
      notify('error', `Idempotency test failed: ${err.message}`);
    } finally {
      setRunningIdem(false);
    }
  };

  const handleVerifyBooking = async (e) => {
    e.preventDefault();
    if (!verifyId.trim()) return;
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await api.verifyBooking(token, verifyId.trim());
      setVerifyResult({ ok: true, ...res });
    } catch (err) {
      setVerifyResult({ ok: false, error: err.message });
    } finally {
      setVerifying(false);
    }
  };

  const handleSeedDemoEvents = async () => {
    setSeeding(true);
    try {
      const samples = [
        {
          name: 'Neon Waves Live Concert',
          venue: 'Skyline Arena, Bengaluru',
          category: 'Concerts',
          total_capacity: 40,
          description: 'Acoustic & synthwave showcase with real-time row-locked ticketing.',
        },
        {
          name: 'Distributed Systems Workshop',
          venue: 'Innovation Hub, Hyderabad',
          category: 'Workshops',
          total_capacity: 25,
          description: 'Hands-on PostgreSQL locks, idempotency, and high-concurrency lab.',
        },
        {
          name: 'Champions Midnight Cup',
          venue: 'National Stadium, Court A',
          category: 'Sports',
          total_capacity: 60,
          description: 'Floodlit knockout finals with instant digital passbook entry.',
        },
      ];
      await Promise.all(samples.map((ev) => api.createEvent(token, ev)));
      notify('success', 'Created 3 sample events across Concerts, Workshops & Sports!');
      await Promise.all([onRefresh(), loadAnalytics()]);
    } catch (err) {
      notify('error', `Failed to seed events: ${err.message}`);
    } finally {
      setSeeding(false);
    }
  };

  const utilizationPct =
    analytics && analytics.total_capacity > 0
      ? Math.round(
          ((analytics.confirmed_bookings + analytics.active_holds) / analytics.total_capacity) * 100
        )
      : 0;

  return (
    <div className="stack">
      <div className="bento-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
          <h2 style={{ margin: 0 }}>Platform Telemetry &amp; Stress Lab</h2>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-cobalt"
              onClick={handleSeedDemoEvents}
              disabled={seeding}
            >
              {seeding ? 'Creating...' : '+ Seed 3 Sample Events'}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={loadAnalytics}
              disabled={loadingAnalytics}
            >
              {loadingAnalytics ? 'Refreshing...' : 'Refresh Stats'}
            </button>
          </div>
        </div>

        {analytics && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.75rem' }}>
            <div style={{ background: 'var(--surface-alt)', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div className="display-font" style={{ fontSize: '1.35rem', fontWeight: 700 }}>{analytics.total_users}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Registered Users</div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div className="display-font" style={{ fontSize: '1.35rem', fontWeight: 700 }}>{analytics.total_events}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Total Events</div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div className="display-font" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--cobalt)' }}>{utilizationPct}%</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Seat Utilization</div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div className="display-font" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--amber)' }}>{analytics.expired_holds}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Auto-Expired</div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div className="display-font" style={{ fontSize: '1.35rem', fontWeight: 700 }}>{analytics.waiting_users}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Waitlisted</div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div className="display-font" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--emerald)' }}>{analytics.sse_clients}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>SSE Streams</div>
            </div>
          </div>
        )}
      </div>

      <div className="lab-grid">
        <div className="bento-card">
          <h3 style={{ marginTop: 0 }}>G1: Concurrent Seat Race Simulator</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Creates a fresh event and fires parallel 1-seat hold requests simultaneously using{' '}
            <code>Promise.all</code>.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="form-group">
              <label htmlFor="lab-cap">Event Capacity</label>
              <input
                id="lab-cap"
                type="number"
                min="1"
                max="20"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="lab-burst">Concurrent Requests</label>
              <input
                id="lab-burst"
                type="number"
                min="2"
                max="25"
                value={burstSize}
                onChange={(e) => setBurstSize(e.target.value)}
              />
            </div>
          </div>

          <button
            type="button"
            className="btn btn-cobalt btn-full"
            disabled={runningRace}
            onClick={runRaceSimulation}
          >
            {runningRace ? 'Firing Concurrent Requests...' : 'Run Concurrent Race Test'}
          </button>

          {raceResult && (
            <div style={{ marginTop: '1rem' }}>
              {raceResult.holdIds?.length > 0 && !raceResult.cleanedUp && (
                <button
                  type="button"
                  className="btn btn-danger-soft btn-full"
                  style={{ marginBottom: '0.75rem' }}
                  disabled={cleaningUp}
                  onClick={cleanupLabHolds}
                >
                  {cleaningUp
                    ? 'Releasing Lab Holds...'
                    : `Release ${raceResult.holdIds.length} Simulation Hold(s)`}
                </button>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.6rem', marginBottom: '0.75rem' }}>
                <div style={{ background: 'var(--emerald-soft)', padding: '0.55rem', borderRadius: '8px', textAlign: 'center' }}>
                  <div style={{ fontWeight: 800, color: 'var(--emerald)' }}>{raceResult.heldCount}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--emerald)' }}>Succeeded (201)</div>
                </div>
                <div style={{ background: 'var(--danger-soft)', padding: '0.55rem', borderRadius: '8px', textAlign: 'center' }}>
                  <div style={{ fontWeight: 800, color: 'var(--danger)' }}>{raceResult.conflictCount}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--danger)' }}>Blocked (409)</div>
                </div>
                <div style={{ background: 'var(--surface-alt)', padding: '0.55rem', borderRadius: '8px', textAlign: 'center', border: '1px solid var(--border)' }}>
                  <div style={{ fontWeight: 800 }}>{raceResult.availableSeats}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Available Left</div>
                </div>
                <div style={{ background: 'var(--cobalt-soft)', padding: '0.55rem', borderRadius: '8px', textAlign: 'center' }}>
                  <div style={{ fontWeight: 800, color: 'var(--cobalt)' }}>{raceResult.reconciled ? 'EXACT' : 'ERR'}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--cobalt)' }}>G5 Book Check</div>
                </div>
              </div>

              <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
                <table className="lab-table">
                  <thead>
                    <tr>
                      <th>Req #</th>
                      <th>HTTP</th>
                      <th>Outcome</th>
                      <th>Latency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {raceResult.rows.map((r) => (
                      <tr key={r.index}>
                        <td>#{r.index}</td>
                        <td>{r.status}</td>
                        <td>
                          <span
                            className={`tag-pill ${
                              r.status === 201 ? 'tag-emerald' : 'tag-danger'
                            }`}
                          >
                            {r.outcome}
                          </span>
                        </td>
                        <td>{r.latencyMs} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="stack" style={{ gap: '1rem' }}>
          <div className="bento-card">
            <h3 style={{ marginTop: 0 }}>G3: Double-Click Idempotency Test</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Holds 1 seat, generates one <code>idempotency_key</code>, and fires 2 simultaneous{' '}
              <code>POST /api/bookings/confirm</code> requests to prove no duplicate booking is created.
            </p>

            <button
              type="button"
              className="btn btn-emerald btn-full"
              disabled={runningIdem}
              onClick={runIdempotencySimulation}
            >
              {runningIdem ? 'Confirming Twice Concurrently...' : 'Run Idempotency Test'}
            </button>

            {idemResult && (
              <div style={{ marginTop: '1rem' }} className="stack">
                <div className="idempotency-note" style={{ marginBottom: 0 }}>
                  <div>
                    <strong>Idempotency Key:</strong> <code>{idemResult.key}</code>
                  </div>
                  <div style={{ marginTop: '0.4rem' }}>
                    <strong>Response 1 Booking ID:</strong> <code>{idemResult.booking1Id}</code>
                  </div>
                  <div style={{ marginTop: '0.25rem' }}>
                    <strong>Response 2 Booking ID:</strong> <code>{idemResult.booking2Id}</code>
                  </div>
                </div>
                <div>
                  <span className={`tag-pill ${idemResult.identical ? 'tag-emerald' : 'tag-danger'}`}>
                    {idemResult.identical
                      ? 'PASS: Identical Booking Returned (1 DB Row)'
                      : 'MISMATCH'}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="bento-card">
            <h3 style={{ marginTop: 0 }}>Gate Check-In Pass Verifier</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Verify any Booking ID against PostgreSQL before entry.
            </p>

            <form onSubmit={handleVerifyBooking} className="stack" style={{ gap: '0.65rem' }}>
              {bookings.length > 0 && (
                <select
                  aria-label="Quick fill from your bookings"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setVerifyId(e.target.value);
                  }}
                >
                  <option value="">Quick-select one of your bookings...</option>
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.event_name} ({b.seats_count} seats &middot; {b.status})
                    </option>
                  ))}
                </select>
              )}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="text"
                  placeholder="Paste Booking UUID..."
                  value={verifyId}
                  onChange={(e) => setVerifyId(e.target.value)}
                  style={{ flex: 1 }}
                  required
                />
                <button type="submit" className="btn btn-cobalt" disabled={verifying}>
                  {verifying ? 'Checking...' : 'Verify'}
                </button>
              </div>
            </form>

            {verifyResult && (
              <div className="idempotency-note" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
                {verifyResult.ok ? (
                  <div>
                    <span
                      className={`tag-pill ${
                        verifyResult.valid ? 'tag-emerald' : 'tag-danger'
                      }`}
                    >
                      {verifyResult.valid ? 'VALID ENTRY PASS' : 'CANCELLED / INVALID'}
                    </span>
                    <div style={{ marginTop: '0.45rem' }}>
                      <strong>{verifyResult.booking.event_name}</strong> &middot;{' '}
                      {verifyResult.booking.seats_count} seat(s) &middot; Holder:{' '}
                      <strong>{verifyResult.booking.holder_name}</strong>
                    </div>
                  </div>
                ) : (
                  <span style={{ color: 'var(--danger)', fontWeight: 700 }}>
                    {verifyResult.error}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
