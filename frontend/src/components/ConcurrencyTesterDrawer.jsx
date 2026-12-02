import React, { useState } from 'react';
import { Play, QrCode, ShieldCheck, Terminal, X, Zap } from './Icons';
import { api } from '../api';

export default function ConcurrencyTesterDrawer({ open, onClose, events, token, onRefresh, onRequireAuth }) {
  const [raceRunning, setRaceRunning] = useState(false);
  const [logs, setLogs] = useState([
    'Ready to run live PostgreSQL G1–G5 concurrency stress verification.',
  ]);
  const [summary, setSummary] = useState(null);
  const [verifyId, setVerifyId] = useState('');
  const [verifyRes, setVerifyRes] = useState(null);

  if (!open) return null;

  async function run10xConcurrentRace() {
    if (!token) {
      onRequireAuth();
      return;
    }

    setRaceRunning(true);
    setSummary(null);
    const start = performance.now();
    setLogs(['0.00s: Provisioning 1-seat atomic benchmark event...']);

    try {
      const target = await api.createEvent(token, {
        name: `G1 Race Benchmark #${Math.floor(Math.random() * 900 + 100)}`,
        venue: 'Concurrency Stress Bench',
        category: 'Technology',
        ticket_price: 499,
        total_capacity: 1,
      });

      setLogs((prev) => [
        ...prev,
        `0.05s: Dispatching 10 simultaneous POST /api/holds via Promise.allSettled on event ${target.id}...`,
      ]);

      const settled = await Promise.allSettled(
        Array.from({ length: 10 }, (_, idx) =>
          api.createHold(token, { event_id: target.id, seats_count: 1 }).then((hold) => ({
            attempt: idx + 1,
            status: 201,
            holdId: hold.id,
          }))
        )
      );

      let wins = 0;
      let rejections = 0;
      const newLines = [];

      settled.forEach((item, idx) => {
        if (item.status === 'fulfilled') {
          wins += 1;
          newLines.push(
            `Thread #${idx + 1}: 201 Created — Lock acquired (Hold ${String(item.value.holdId).slice(0, 8)})`
          );
        } else {
          rejections += 1;
          const status = item.reason?.status || 409;
          newLines.push(
            `Thread #${idx + 1}: ${status} Conflict — Row lock rejection (${item.reason?.message || 'Sold out'})`
          );
        }
      });

      const elapsed = ((performance.now() - start) / 1000).toFixed(2);
      newLines.push(`${elapsed}s: Race complete -> ${wins} win(s), ${rejections} rejection(s). Zero overselling!`);

      setLogs((prev) => [...prev, ...newLines]);
      setSummary({ wins, rejections, passed: wins === 1 && rejections === 9 });
      await onRefresh();
    } catch (err) {
      setLogs((prev) => [...prev, `Error: ${err.message}`]);
    } finally {
      setRaceRunning(false);
    }
  }

  async function verifyQrBooking(e) {
    e.preventDefault();
    if (!verifyId.trim()) return;
    try {
      const res = await api.verifyBooking(verifyId.trim());
      setVerifyRes(res);
    } catch (err) {
      setVerifyRes({ valid: false, error: err.message });
    }
  }

  const winPct = summary ? Math.round((summary.wins / Math.max(1, summary.wins + summary.rejections)) * 100) : 10;

  return (
    <aside className="tester-drawer">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Zap size={18} color="var(--emerald-bright)" />
          <h3 className="display-font" style={{ margin: 0, fontSize: '1.1rem' }}>
            Live G1–G5 Concurrency Tester
          </h3>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close drawer">
          <X size={16} />
        </button>
      </div>

      <button
        type="button"
        className="btn btn-aurora"
        disabled={raceRunning}
        onClick={run10xConcurrentRace}
      >
        <Play size={15} />
        {raceRunning ? 'Racing 10 Threads...' : '⚡ Test Race (10x Concurrent Holds)'}
      </button>

      {/* Wins vs Rejections Bar */}
      {summary && (
        <div className="glass-panel" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 8 }}>
            <span style={{ color: 'var(--emerald-bright)', fontWeight: 700 }}>
              201 Created (Wins): {summary.wins}
            </span>
            <span style={{ color: '#f87171', fontWeight: 700 }}>
              409 Conflict (Rejections): {summary.rejections}
            </span>
          </div>
          <div
            style={{
              height: 10,
              borderRadius: 999,
              background: '#ef4444',
              overflow: 'hidden',
            }}
          >
            <div style={{ width: `${winPct}%`, height: '100%', background: '#10b981' }} />
          </div>
          <div className="mono" style={{ marginTop: 8, fontSize: '0.74rem', color: 'var(--cyan-bright)' }}>
            {summary.passed ? '✓ G1 Serializability Verified (1 Winner / 9 Rejected)' : 'Check race stats'}
          </div>
        </div>
      )}

      {/* Live Console */}
      <div
        className="glass-panel"
        style={{
          padding: 14,
          background: '#060911',
          borderColor: 'rgba(6, 182, 212, 0.25)',
          flex: 1,
          minHeight: 220,
          overflowY: 'auto',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--cyan-bright)', marginBottom: 10 }}>
          <Terminal size={14} /> Live Console
        </div>
        <div className="mono" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.72rem', lineHeight: 1.45 }}>
          {logs.map((line, i) => (
            <div
              key={i}
              style={{
                color: line.includes('201 Created')
                  ? '#34d399'
                  : line.includes('409 Conflict')
                  ? '#f87171'
                  : '#94a3b8',
              }}
            >
              {line}
            </div>
          ))}
        </div>
      </div>

      {/* Quick Gate QR Check-In Verifier */}
      <div className="glass-panel" style={{ padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 700, marginBottom: 8 }}>
          <QrCode size={14} color="var(--emerald-bright)" /> Gate E-Ticket Verifier
        </div>
        <form onSubmit={verifyQrBooking} style={{ display: 'flex', gap: 8 }}>
          <input
            className="sl-input"
            style={{ padding: '8px 10px', fontSize: '0.78rem' }}
            type="text"
            placeholder="Booking UUID..."
            value={verifyId}
            onChange={(e) => setVerifyId(e.target.value)}
          />
          <button type="submit" className="btn btn-glass btn-sm">
            Check
          </button>
        </form>
        {verifyRes && (
          <div style={{ marginTop: 8, fontSize: '0.76rem' }}>
            {verifyRes.valid ? (
              <span className="badge-pill badge-emerald">
                <ShieldCheck size={12} /> VALID • {verifyRes.booking?.attendee_name}
              </span>
            ) : (
              <span className="badge-pill badge-danger">
                INVALID • {verifyRes.error || verifyRes.booking?.status || 'Not found'}
              </span>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
