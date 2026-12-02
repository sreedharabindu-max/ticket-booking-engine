import React, { useState } from 'react';
import { Activity, CheckCircle2, Database, Play, QrCode, ShieldCheck, Sparkles, Zap } from './Icons';
import { api } from '../api';

export default function ConcurrencyLab({ events, analytics, token, onRefresh }) {
  const [raceEventId, setRaceEventId] = useState(events[0]?.id || '');
  const [raceResult, setRaceResult] = useState(null);
  const [raceRunning, setRaceRunning] = useState(false);

  const [idemRunning, setIdemRunning] = useState(false);
  const [idemResult, setIdemResult] = useState(null);

  const [verifyInput, setVerifyInput] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);
  const [seeding, setSeeding] = useState(false);

  async function runRaceSimulation() {
    if (!token) return;
    setRaceRunning(true);
    setRaceResult(null);
    try {
      const target = await api.createEvent(token, {
        name: `Race Probe #${Math.floor(Math.random() * 900 + 100)}`,
        venue: 'Concurrency Bench Arena',
        category: 'Technology',
        ticket_price: 499,
        total_capacity: 1,
      });

      const attempts = Array.from({ length: 20 }, () =>
        api
          .createHold(token, { event_id: target.id, seats_count: 1 })
          .then((h) => ({ ok: true, id: h.id }))
          .catch((e) => ({ ok: false, err: e.message }))
      );

      const settled = await Promise.all(attempts);
      const won = settled.filter((r) => r.ok);
      const rejected = settled.filter((r) => !r.ok);

      setRaceResult({
        eventName: target.name,
        totalAttempts: settled.length,
        succeeded: won.length,
        rejected: rejected.length,
        passed: won.length === 1 && rejected.length === 19,
      });
      await onRefresh();
    } catch (err) {
      setRaceResult({ error: err.message });
    } finally {
      setRaceRunning(false);
    }
  }

  async function runIdempotencySimulation() {
    if (!token || !events.length) return;
    setIdemRunning(true);
    setIdemResult(null);
    try {
      const candidate = events.find((e) => Number(e.available_seats) >= 1) || events[0];
      const hold = await api.createHold(token, { event_id: candidate.id, seats_count: 1 });
      const key = crypto.randomUUID ? crypto.randomUUID() : `idem-${Date.now()}`;

      const [r1, r2, r3] = await Promise.all([
        api.confirmBooking(token, { hold_id: hold.id, idempotency_key: key }),
        api.confirmBooking(token, { hold_id: hold.id, idempotency_key: key }),
        api.confirmBooking(token, { hold_id: hold.id, idempotency_key: key }),
      ]);

      setIdemResult({
        idempotencyKey: key,
        bookingId1: r1.id,
        bookingId2: r2.id,
        bookingId3: r3.id,
        exactSameRecord: r1.id === r2.id && r2.id === r3.id,
      });
      await onRefresh();
    } catch (err) {
      setIdemResult({ error: err.message });
    } finally {
      setIdemRunning(false);
    }
  }

  async function handleVerifyBooking(e) {
    e.preventDefault();
    if (!verifyInput.trim()) return;
    setVerifyResult(null);
    try {
      const res = await api.verifyBooking(verifyInput.trim());
      setVerifyResult(res);
    } catch (err) {
      setVerifyResult({ valid: false, error: err.message });
    }
  }

  async function handleSeedDemoEvents() {
    if (!token) return;
    setSeeding(true);
    try {
      const seeds = [
        {
          name: 'Hyderabad Indie Symphony Night',
          venue: 'Shilpakala Vedika, Hyderabad',
          event_date: '2026-12-18 • 19:30',
          category: 'Music',
          ticket_price: 799,
          total_capacity: 120,
          description: 'Acoustic ensemble & electronic light production in Hyderabad.',
        },
        {
          name: 'Symphony Under The Stars',
          venue: 'Chowdiah Memorial Hall, Bengaluru',
          event_date: '2026-12-20 • 19:00',
          category: 'Music',
          ticket_price: 999,
          total_capacity: 112,
          description: 'Open-stage strings and contemporary vocal showcase in Bengaluru.',
        },
        {
          name: 'Distributed Systems & AI Conf',
          venue: 'HICC Novotel Arena, Hyderabad',
          event_date: '2026-12-23 • 09:30',
          category: 'Technology',
          ticket_price: 1299,
          total_capacity: 150,
          description: 'Deep dive into atomic seat reservation systems and LLM orchestration.',
        },
      ];
      for (const s of seeds) {
        await api.createEvent(token, s);
      }
      await onRefresh();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Live Cluster Telemetry */}
      {analytics && (
        <div className="kpi-grid-4">
          <div className="kpi-dark-card">
            <div className="label">Total Registered Users</div>
            <div className="value" style={{ color: 'var(--emerald-bright)' }}>
              {analytics.total_users}
            </div>
            <div className="sub">PostgreSQL verified accounts</div>
          </div>
          <div className="kpi-dark-card">
            <div className="label">Published Live Events</div>
            <div className="value" style={{ color: 'var(--sky)' }}>
              {analytics.total_events}
            </div>
            <div className="sub">{analytics.total_capacity} aggregate seats</div>
          </div>
          <div className="kpi-dark-card">
            <div className="label">Active SSE Streams</div>
            <div className="value" style={{ color: 'var(--amber)' }}>
              {analytics.sse_clients}
            </div>
            <div className="sub">Zero-latency broadcast</div>
          </div>
          <div className="kpi-dark-card">
            <div className="label">Waitlist Queue</div>
            <div className="value">{analytics.waiting_users}</div>
            <div className="sub">Auto-notified on cancel</div>
          </div>
        </div>
      )}

      {/* Seed & Gate Verifier */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
        <div className="dark-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Zap size={18} color="var(--amber)" />
            <h3 style={{ margin: 0, fontSize: '1.08rem' }}>G1 • 20-Thread Last-Seat Race</h3>
          </div>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
            Creates a temporary 1-seat event and fires 20 simultaneous <span className="mono">POST /api/holds</span> requests to prove only 1 buyer succeeds.
          </p>
          <button
            type="button"
            className="btn btn-emerald btn-sm"
            disabled={raceRunning}
            onClick={runRaceSimulation}
          >
            <Play size={14} /> {raceRunning ? 'Racing 20 Requests...' : 'Run 20x Race Test'}
          </button>

          {raceResult && (
            <div
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 12,
                background: 'var(--bg-input)',
                border: '1px solid var(--border)',
                fontSize: '0.82rem',
              }}
            >
              {raceResult.error ? (
                <span style={{ color: '#fca5a5' }}>{raceResult.error}</span>
              ) : (
                <>
                  <div style={{ fontWeight: 700, color: raceResult.passed ? 'var(--emerald-bright)' : '#fca5a5' }}>
                    {raceResult.passed ? 'PASSED: Strictly 1 Winner, 19 Rejected (409)' : 'Check anomalies'}
                  </div>
                  <div className="mono" style={{ marginTop: 4, color: 'var(--text-muted)' }}>
                    Won: {raceResult.succeeded} • Rejected: {raceResult.rejected}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="dark-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <ShieldCheck size={18} color="var(--sky)" />
            <h3 style={{ margin: 0, fontSize: '1.08rem' }}>G3 • Triple-Submit Idempotency</h3>
          </div>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
            Fires 3 simultaneous <span className="mono">POST /api/bookings/confirm</span> calls sharing one idempotency UUID to confirm zero duplicate charges.
          </p>
          <button
            type="button"
            className="btn btn-dark btn-sm"
            disabled={idemRunning || !events.length}
            onClick={runIdempotencySimulation}
          >
            <Activity size={14} /> {idemRunning ? 'Testing Retries...' : 'Run Idempotency Test'}
          </button>

          {idemResult && (
            <div
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 12,
                background: 'var(--bg-input)',
                border: '1px solid var(--border)',
                fontSize: '0.8rem',
              }}
            >
              {idemResult.error ? (
                <span style={{ color: '#fca5a5' }}>{idemResult.error}</span>
              ) : (
                <>
                  <div style={{ fontWeight: 700, color: idemResult.exactSameRecord ? 'var(--emerald-bright)' : '#fca5a5' }}>
                    <CheckCircle2 size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    {idemResult.exactSameRecord ? 'PASSED: Identical Booking Returned' : 'Mismatch'}
                  </div>
                  <div className="mono" style={{ marginTop: 4, color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                    ID: {idemResult.bookingId1}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Gate QR Check-in Verifier + Demo Catalog Seeder */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
        <div className="dark-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <QrCode size={18} color="var(--emerald-bright)" />
            <h3 style={{ margin: 0, fontSize: '1.08rem' }}>Gate Entry Check-In Verifier</h3>
          </div>
          <form onSubmit={handleVerifyBooking} style={{ display: 'flex', gap: 8 }}>
            <input
              className="sl-input"
              type="text"
              placeholder="Paste Booking UUID..."
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
            />
            <button type="submit" className="btn btn-emerald btn-sm">
              Verify
            </button>
          </form>
          {verifyResult && (
            <div style={{ marginTop: 12, fontSize: '0.82rem' }}>
              {verifyResult.valid ? (
                <span className="badge-pill badge-published">
                  VALID ENTRY • {verifyResult.booking?.attendee_name} ({verifyResult.booking?.seats_count} seats)
                </span>
              ) : (
                <span className="badge-pill badge-danger">
                  INVALID • {verifyResult.error || verifyResult.booking?.status || 'Not found'}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="dark-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Database size={18} color="var(--sky)" />
            <h3 style={{ margin: 0, fontSize: '1.08rem' }}>Seed Showcase Events</h3>
          </div>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 0 }}>
            Populate 3 curated Hyderabad & Bengaluru paid events into PostgreSQL with real-time pricing.
          </p>
          <button type="button" className="btn btn-amber btn-sm" disabled={seeding} onClick={handleSeedDemoEvents}>
            <Sparkles size={14} /> {seeding ? 'Seeding...' : 'Seed 3 Curated Events'}
          </button>
        </div>
      </div>
    </div>
  );
}
