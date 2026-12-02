import React, { useMemo, useState } from 'react';
import { Check, Copy, MapPin, Printer, ShieldCheck, X } from './Icons';

function DeterministicQrSvg({ seed }) {
  const cells = useMemo(() => {
    let hash = 2166136261;
    const text = String(seed || 'SEATLOCK');
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const size = 21;
    const grid = [];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const inTopLeft = r < 7 && c < 7;
        const inTopRight = r < 7 && c >= size - 7;
        const inBottomLeft = r >= size - 7 && c < 7;
        let fill = false;
        if (inTopLeft || inTopRight || inBottomLeft) {
          const lr = r < 7 ? r : r - (size - 7);
          const lc = c < 7 ? c : c - (size - 7);
          fill =
            lr === 0 ||
            lr === 6 ||
            lc === 0 ||
            lc === 6 ||
            (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
        } else {
          hash = Math.imul(hash ^ (r * 31 + c), 1103515245) + 12345;
          fill = (hash >>> 16) % 2 === 0;
        }
        if (fill) grid.push({ r, c });
      }
    }
    return grid;
  }, [seed]);

  return (
    <svg width="160" height="160" viewBox="0 0 21 21" style={{ background: '#ffffff', padding: 10, borderRadius: 14 }}>
      {cells.map((cell, idx) => (
        <rect key={idx} x={cell.c} y={cell.r} width="1" height="1" fill="#090e1a" />
      ))}
    </svg>
  );
}

export default function TicketModal({ booking, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!booking) return null;

  const totalPaid = Number(booking.ticket_price || 0) * Number(booking.seats_count || 1);

  async function copyBookingId() {
    try {
      await navigator.clipboard.writeText(booking.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 440, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className="badge-pill badge-published">
            <ShieldCheck size={13} /> VERIFIED ENTRY PASS
          </span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <h3 className="serif-display" style={{ margin: '0 0 6px', fontSize: '1.45rem' }}>
          {booking.event_name}
        </h3>
        <div style={{ fontSize: '0.82rem', color: 'var(--emerald-bright)', marginBottom: 18 }}>
          <MapPin size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
          {booking.venue || 'Main Auditorium'} • {booking.event_date || 'Confirmed Live'}
        </div>

        <div style={{ display: 'inline-block', marginBottom: 16 }}>
          <DeterministicQrSvg seed={booking.id} />
        </div>

        <div
          style={{
            padding: 14,
            borderRadius: 14,
            background: 'var(--bg-input)',
            border: '1px solid var(--border)',
            marginBottom: 16,
            textAlign: 'left',
            fontSize: '0.82rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ color: 'var(--text-muted)' }}>Seats Admitted</span>
            <strong>{booking.seats_count} Guest(s)</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ color: 'var(--text-muted)' }}>Amount Paid</span>
            <strong style={{ color: 'var(--amber)' }}>
              {totalPaid > 0 ? `₹${totalPaid.toLocaleString('en-IN')}` : 'Free Pass'}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)' }}>Pass UUID</span>
            <span className="mono" style={{ fontSize: '0.72rem' }}>
              {booking.id.slice(0, 18)}...
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-dark" style={{ flex: 1 }} onClick={copyBookingId}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied ID' : 'Copy ID'}
          </button>
          <button type="button" className="btn btn-emerald" style={{ flex: 1 }} onClick={() => window.print()}>
            <Printer size={15} /> Print Pass
          </button>
        </div>
      </div>
    </div>
  );
}
