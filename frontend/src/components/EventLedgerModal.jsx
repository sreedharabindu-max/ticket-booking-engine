import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from './Icons';
import { api } from '../api';
import { formatLocalDateTime } from '../utils/dateFormat';

export default function EventLedgerModal({ event, onClose }) {
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!event) return;
    let active = true;
    setLoading(true);
    api
      .getEventLedger(event.id)
      .then((res) => {
        if (active) setLedger(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load ledger');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [event]);

  if (!event) return null;

  const ev = ledger?.event || event;
  const available = Number(ev.available_seats || 0);
  const activeHolds = Number(ev.active_holds || 0);
  const confirmed = Number(ev.confirmed_bookings || 0);
  const capacity = Number(ev.total_capacity || 0);
  const sum = available + activeHolds + confirmed;
  const reconciled = sum === capacity;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className={`badge-pill ${reconciled ? 'badge-emerald' : 'badge-danger'}`}>
            <ShieldCheck size={13} /> G5 AUDIT RECONCILIATION
          </span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <h3 className="display-font" style={{ margin: '0 0 14px', fontSize: '1.4rem' }}>
          {ev.name}
        </h3>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 10,
            marginBottom: 14,
          }}
        >
          {[
            { label: 'Capacity', val: capacity, color: 'var(--text)' },
            { label: 'Available', val: available, color: 'var(--emerald-bright)' },
            { label: 'Held', val: activeHolds, color: 'var(--amber)' },
            { label: 'Booked', val: confirmed, color: 'var(--cyan-bright)' },
          ].map((k) => (
            <div
              key={k.label}
              className="glass-panel"
              style={{ padding: 12, borderRadius: 12, textAlign: 'center' }}
            >
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{k.label}</div>
              <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: k.color }}>
                {k.val}
              </div>
            </div>
          ))}
        </div>

        <div
          className="mono"
          style={{
            padding: '10px 14px',
            borderRadius: 12,
            background: 'var(--emerald-soft)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: 'var(--emerald-bright)',
            fontSize: '0.78rem',
            marginBottom: 14,
          }}
        >
          Invariant Check: {available} + {activeHolds} + {confirmed} = {sum} / {capacity} (
          {reconciled ? 'Reconciled ✓' : 'Mismatch'})
        </div>

        {loading ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>Loading transaction timeline...</div>
        ) : error ? (
          <div style={{ color: '#fca5a5', fontSize: '0.86rem' }}>{error}</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 240, overflowY: 'auto' }}>
            {(ledger?.activity || []).map((act, idx) => (
              <div
                key={`${act.kind || act.type}-${act.id || idx}-${idx}`}
                style={{
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.8rem',
                }}
              >
                <div>
                  <strong>{act.actor_name || 'Attendee'}</strong> • {act.seats_count} seat(s) •{' '}
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>
                    {formatLocalDateTime(act.timestamp)}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {act.kind || act.type}
                  </span>
                  <span className="badge-pill badge-cyan" style={{ fontSize: '0.66rem', padding: '2px 8px' }}>
                    {act.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
