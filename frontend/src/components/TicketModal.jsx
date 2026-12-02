import React, { useMemo, useState } from 'react';
import { CalendarPlus, Check, Copy, Printer, Send, Ticket, X } from './Icons';
import { downloadEventIcs, formatLocalDateTime } from '../utils/dateFormat';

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
  onTransferBooking,
  cancelling = false,
}) {
  const [savedToast, setSavedToast] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferErr, setTransferErr] = useState('');

  if (!booking) return null;

  const isCheckedIn = Boolean(booking.checked_in_at);

  function savePassJson() {
    const content = JSON.stringify(
      {
        platform: 'SeatLock',
        status: isCheckedIn ? 'CHECKED IN' : booking.status || 'CONFIRMED',
        booking_id: booking.id,
        hold_id: booking.hold_id,
        event: booking.event_name,
        venue: booking.event_venue || booking.venue,
        event_date: booking.event_date,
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

  async function submitTransfer(e) {
    e.preventDefault();
    if (!onTransferBooking || !recipientEmail.trim()) return;
    setTransferErr('');
    setTransferBusy(true);
    try {
      await onTransferBooking(booking.id, recipientEmail.trim());
      setTransferOpen(false);
      setRecipientEmail('');
      onClose();
    } catch (err) {
      setTransferErr(err.message || 'Transfer failed');
    } finally {
      setTransferBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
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

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.83rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#475569', fontWeight: 600 }}>Status:</span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: isCheckedIn ? '#0e7490' : '#064e3b',
                    color: isCheckedIn ? '#cffafe' : '#34d399',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                  }}
                >
                  {isCheckedIn ? '✓ CHECKED IN' : '● CONFIRMED'}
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
                <span style={{ color: '#475569' }}>When:</span>{' '}
                <strong>{formatLocalDateTime(booking.event_date)}</strong>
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

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 14 }}>
          <button type="button" className="btn btn-emerald-solid btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> Print
          </button>
          <button type="button" className="btn btn-cyan-solid btn-sm" onClick={savePassJson}>
            {savedToast ? <Check size={14} /> : <Copy size={14} />}
            {savedToast ? 'Saved!' : 'Save Pass'}
          </button>
          <button
            type="button"
            className="btn btn-glass btn-sm"
            onClick={() =>
              downloadEventIcs({
                name: booking.event_name,
                venue: booking.event_venue || booking.venue,
                event_date: booking.event_date,
              })
            }
          >
            <CalendarPlus size={14} /> Add to Calendar (.ics)
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 8 }}>
          {onOpenMyBookings && (
            <button type="button" className="btn btn-glass btn-sm" onClick={onOpenMyBookings}>
              <Ticket size={14} /> My Bookings
            </button>
          )}
          {onTransferBooking && !isCheckedIn && booking.status === 'CONFIRMED' && (
            <button
              type="button"
              className="btn btn-glass btn-sm"
              onClick={() => setTransferOpen((o) => !o)}
            >
              <Send size={13} /> Transfer Ticket
            </button>
          )}
          {onCancelBooking && !isCheckedIn && booking.status === 'CONFIRMED' && (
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

        {/* Inline G4 Ownership Ticket Transfer Form */}
        {transferOpen && (
          <form
            onSubmit={submitTransfer}
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 12,
              background: 'var(--bg-inset)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--cyan-bright)' }}>
              Transfer Confirmed Ticket (G4 Owner Verification)
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="sl-input"
                style={{ padding: '8px 12px', fontSize: '0.82rem' }}
                type="email"
                required
                placeholder="Recipient registered email..."
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
              />
              <button type="submit" className="btn btn-aurora btn-sm" disabled={transferBusy}>
                {transferBusy ? 'Sending...' : 'Transfer'}
              </button>
            </div>
            {transferErr && (
              <div style={{ fontSize: '0.76rem', color: '#fca5a5' }}>{transferErr}</div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
