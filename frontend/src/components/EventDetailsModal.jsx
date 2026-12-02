import React, { useState } from 'react';
import { BellPlus, CalendarPlus, FileSearch, Lock, MapPin, Minus, Plus, X } from './Icons';
import AuditoriumHall from './AuditoriumHall';

export default function EventDetailsModal({
  event,
  isWaitlisted,
  onClose,
  onHold,
  onToggleWaitlist,
  onOpenLedger,
  holdingBusy,
}) {
  const [seatsCount, setSeatsCount] = useState(1);

  if (!event) return null;

  const available = Number(event.available_seats || 0);
  const price = Number(event.ticket_price || 0);
  const totalEst = price * seatsCount;

  function downloadIcs() {
    const dt = (event.event_date || '2026-12-20').replace(/-/g, '') + 'T190000Z';
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//SeatLock//Ticketing//EN',
      'BEGIN:VEVENT',
      `SUMMARY:${event.name}`,
      `LOCATION:${event.venue || 'Main Auditorium'}`,
      `DTSTART:${dt}`,
      `DESCRIPTION:${event.description || 'Reserved via SeatLock'}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(event.name || 'event').replace(/[^a-z0-9]/gi, '_')}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 740 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              <span className="badge-pill badge-sky">{event.category || 'General'}</span>
              <span className="badge-pill badge-amber">
                {price > 0 ? `₹${price.toLocaleString('en-IN')} / seat` : 'Free Entry'}
              </span>
              <span className={`badge-pill ${available > 0 ? 'badge-published' : 'badge-danger'}`}>
                {available > 0 ? `${available} seats open` : 'Sold Out'}
              </span>
            </div>
            <h2 className="serif-display" style={{ margin: '0 0 6px', fontSize: '1.65rem' }}>
              {event.name}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--emerald-bright)', fontSize: '0.86rem' }}>
              <MapPin size={15} />
              <span>
                {event.venue || 'Main Auditorium'} • {event.event_date || 'Upcoming'}
              </span>
            </div>
          </div>

          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {event.description && (
          <p style={{ margin: '0 0 16px', fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
            {event.description}
          </p>
        )}

        {/* Interactive Auditorium Seat Preview inside modal */}
        <AuditoriumHall
          event={event}
          compact
          holdingBusy={holdingBusy}
          onHoldSeats={(ev, count) => onHold(ev, count)}
        />

        {/* Quick Seat Quantity Stepper & Actions */}
        <div
          style={{
            marginTop: 16,
            padding: 16,
            borderRadius: 16,
            background: 'var(--bg-input)',
            border: '1px solid var(--border)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-soft)' }}>Quantity:</span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => setSeatsCount((n) => Math.max(1, n - 1))}
              >
                <Minus size={14} />
              </button>
              <span className="mono" style={{ minWidth: 24, textAlign: 'center', fontWeight: 800 }}>
                {seatsCount}
              </span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => setSeatsCount((n) => Math.min(Math.max(1, available), Math.min(10, n + 1)))}
              >
                <Plus size={14} />
              </button>
            </div>
            <span className="mono" style={{ fontSize: '0.85rem', color: 'var(--amber)', fontWeight: 700 }}>
              {price > 0 ? `Est. ₹${totalEst.toLocaleString('en-IN')}` : 'Free Pass'}
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-dark btn-sm" onClick={downloadIcs}>
              <CalendarPlus size={14} /> .ics
            </button>
            <button type="button" className="btn btn-dark btn-sm" onClick={() => onOpenLedger(event)}>
              <FileSearch size={14} /> G5 Ledger
            </button>

            {available > 0 ? (
              <button
                type="button"
                className="btn btn-emerald btn-sm"
                disabled={holdingBusy}
                onClick={() => onHold(event, seatsCount)}
              >
                <Lock size={14} />
                {holdingBusy ? 'Locking...' : `Hold ${seatsCount} Seat${seatsCount > 1 ? 's' : ''} (120s)`}
              </button>
            ) : (
              <button
                type="button"
                className={`btn btn-sm ${isWaitlisted ? 'btn-danger' : 'btn-amber'}`}
                onClick={() => onToggleWaitlist(event)}
              >
                <BellPlus size={14} />
                {isWaitlisted ? 'Leave Waitlist' : 'Join FIFO Waitlist'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
