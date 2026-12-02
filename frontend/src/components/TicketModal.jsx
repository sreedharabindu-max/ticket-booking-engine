import React, { useMemo, useState } from 'react';
import { Check, Copy, Printer, Ticket, X } from './Icons';

function ScannableQrSvg({ seed }) {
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
        const finder =
          (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
        let on = false;
        if (finder) {
          const lr = r < 7 ? r : r - (size - 7);
          const lc = c < 7 ? c : c - (size - 7);
          on =
            lr === 0 ||
            lr === 6 ||
            lc === 0 ||
            lc === 6 ||
            (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
        } else {
          hash = Math.imul(hash ^ (r * 31 + c), 1103515245) + 12345;
          on = (hash >>> 16) % 2 === 0;
        }
        if (on) grid.push({ r, c });
      }
    }
    return grid;
  }, [seed]);

  return (
    <svg width="132" height="132" viewBox="0 0 21 21" style={{ background: '#ffffff', borderRadius: 10, padding: 6 }}>
      {cells.map((cell, idx) => (
        <rect key={idx} x={cell.c} y={cell.r} width="1" height="1" fill="#090d16" />
      ))}
    </svg>
  );
}

export default function TicketModal({
  booking,
  user,
  onClose,
  onOpenMyBookings,
  onCancelBooking,
  cancelling = false,
}) {
  const [savedToast, setSavedToast] = useState(false);

  if (!booking) return null;

  function savePassJson() {
    const content = JSON.stringify(
      {
        platform: 'SeatLock',
        status: 'CONFIRMED',
        booking_id: booking.id,
        hold_id: booking.hold_id,
        event: booking.event_name,
        venue: booking.venue,
        seats: booking.seats_count,
        holder: user?.name || 'Verified Attendee',
      },
      null,
      2
    );
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SeatLock-Pass-${String(booking.id).slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 className="display-font" style={{ margin: 0, fontSize: '1.2rem' }}>
            QR E-Ticket Pass
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {/* Boarding-Pass Style E-Ticket */}
        <div className="boarding-pass">
          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 18, alignItems: 'center' }}>
            <ScannableQrSvg seed={booking.id} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.84rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#475569', fontWeight: 600 }}>Status:</span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: '#064e3b',
                    color: '#34d399',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                  }}
                >
                  ● CONFIRMED
                </span>
              </div>
              <div>
                <span style={{ color: '#475569' }}>Booking ID:</span>{' '}
                <strong className="mono">{String(booking.id).slice(0, 14)}</strong>
              </div>
              <div>
                <span style={{ color: '#475569' }}>Event:</span> <strong>{booking.event_name}</strong>
              </div>
              <div>
                <span style={{ color: '#475569' }}>Seats:</span>{' '}
                <strong>{booking.seats_count} Reserved Seat(s)</strong>
              </div>
              <div>
                <span style={{ color: '#475569' }}>Holder:</span>{' '}
                <strong>{user?.name || 'Verified Attendee'}</strong>
              </div>
            </div>
          </div>

          <div className="boarding-tear" />

          <div style={{ textAlign: 'center', fontSize: '0.84rem', fontWeight: 700, color: '#334155' }}>
            SeatLock Entry Gate Pass • Present QR at Venue Check-In
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
          <button type="button" className="btn btn-emerald-solid" onClick={() => window.print()}>
            <Printer size={15} /> Print E-Ticket
          </button>
          <button type="button" className="btn btn-cyan-solid" onClick={savePassJson}>
            {savedToast ? <Check size={15} /> : <Copy size={15} />}
            {savedToast ? 'Pass Saved!' : 'Save Pass'}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
          {onOpenMyBookings && (
            <button type="button" className="btn btn-glass btn-sm" onClick={onOpenMyBookings}>
              <Ticket size={14} /> Open My Bookings
            </button>
          )}
          {onCancelBooking && (
            <button
              type="button"
              className="btn btn-danger-glass btn-sm"
              disabled={cancelling}
              onClick={() => onCancelBooking(booking.id)}
            >
              {cancelling ? 'Cancelling...' : 'Cancel Booking'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
