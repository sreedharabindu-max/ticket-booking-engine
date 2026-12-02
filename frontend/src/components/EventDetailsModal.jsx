import { useState } from 'react';

function toIcsDate(dateInput) {
  const d = new Date(dateInput || Date.now());
  return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

export default function EventDetailsModal({
  event,
  isSaved,
  token,
  waitlistEntry,
  onToggleSave,
  onHoldSeats,
  onJoinWaitlist,
  onLeaveWaitlist,
  onOpenSeatMap,
  onOpenLedger,
  onRequireAuth,
  onClose,
  notify,
}) {
  const [seats, setSeats] = useState(1);
  const [holding, setHolding] = useState(false);

  const startDate = event.event_date || event.created_at;
  const endDate = new Date(new Date(startDate).getTime() + 2 * 60 * 60 * 1000);
  const maxSeats = Math.max(1, event.available_seats);
  const count = Math.min(seats, maxSeats);

  const handleHold = async () => {
    if (!token) {
      onClose();
      onRequireAuth();
      return;
    }
    setHolding(true);
    try {
      await onHoldSeats(event, count);
      onClose();
    } finally {
      setHolding(false);
    }
  };

  const handleDownloadIcs = () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//SeatLock//Event Ticketing//EN',
      'BEGIN:VEVENT',
      `UID:${event.id}@seatlock`,
      `DTSTAMP:${toIcsDate(new Date())}`,
      `DTSTART:${toIcsDate(startDate)}`,
      `DTEND:${toIcsDate(endDate)}`,
      `SUMMARY:${String(event.name || '').replace(/[\r\n,;]/g, ' ')}`,
      `LOCATION:${String(event.venue || 'Main Auditorium').replace(/[\r\n,;]/g, ' ')}`,
      `DESCRIPTION:${String(event.description || 'Booked via SeatLock').replace(/[\r\n]/g, ' ')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'event'}.ics`;
    link.click();
    URL.revokeObjectURL(url);
    notify('success', 'Calendar invite (.ics) downloaded!');
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="badge badge-pink" style={{ marginBottom: '0.45rem' }}>
              {event.category || 'Concerts'}
            </span>
            <h3>{event.name}</h3>
          </div>
          <button
            type="button"
            className="btn btn-dark"
            style={{ padding: '0.35rem 0.75rem' }}
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div className="idempotency-note">
          <div>
            <strong>Date &amp; Time:</strong> {new Date(startDate).toLocaleString()}
          </div>
          <div style={{ marginTop: '0.3rem' }}>
            <strong>Venue:</strong> {event.venue || 'Main Auditorium'}
          </div>
          <div style={{ marginTop: '0.3rem' }}>
            <strong>Organizer:</strong> {event.organizer_name || 'SeatLock Curated'}
          </div>
          {event.description && (
            <div style={{ marginTop: '0.45rem', lineHeight: 1.45 }}>
              <strong>About:</strong> {event.description}
            </div>
          )}
        </div>

        <div className="kpi-grid-4" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: '1rem' }}>
          <div className="kpi-dark-card" style={{ padding: '0.6rem', textAlign: 'center' }}>
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{event.total_capacity}</div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Capacity</div>
          </div>
          <div className="kpi-dark-card" style={{ padding: '0.6rem', textAlign: 'center' }}>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--green)' }}>
              {event.available_seats}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Open</div>
          </div>
          <div className="kpi-dark-card" style={{ padding: '0.6rem', textAlign: 'center' }}>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--amber)' }}>
              {event.active_holds}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Held</div>
          </div>
          <div className="kpi-dark-card" style={{ padding: '0.6rem', textAlign: 'center' }}>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--pink)' }}>
              {event.confirmed_bookings}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Booked</div>
          </div>
        </div>

        {event.available_seats > 0 ? (
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', marginBottom: '0.75rem' }}>
            <select
              aria-label="Number of seats to hold"
              value={count}
              onChange={(e) => setSeats(Number(e.target.value))}
              style={{ width: '110px' }}
            >
              {Array.from({ length: Math.min(maxSeats, 20) }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1} {i + 1 === 1 ? 'Seat' : 'Seats'}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-pink"
              style={{ flex: 1 }}
              disabled={holding}
              onClick={handleHold}
            >
              {holding ? 'Locking...' : `Hold ${count} Seat(s) (120s)`}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={`btn btn-full ${waitlistEntry ? 'btn-danger-outline' : 'btn-pink'}`}
            style={{ marginBottom: '0.75rem' }}
            onClick={() => {
              if (!token) {
                onClose();
                onRequireAuth();
                return;
              }
              waitlistEntry ? onLeaveWaitlist(event.id) : onJoinWaitlist(event.id, 1);
            }}
          >
            {waitlistEntry ? 'Leave Waitlist' : 'Sold Out — Join Waitlist'}
          </button>
        )}

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-dark" style={{ flex: 1 }} onClick={onToggleSave}>
            {isSaved ? '♥ Saved' : '♡ Save'}
          </button>
          <button type="button" className="btn btn-dark" style={{ flex: 1 }} onClick={handleDownloadIcs}>
            .ics Calendar
          </button>
          <button
            type="button"
            className="btn btn-dark"
            style={{ flex: 1 }}
            onClick={() => {
              onClose();
              onOpenLedger(event);
            }}
          >
            Reconcile
          </button>
          {event.available_seats > 0 && (
            <button
              type="button"
              className="btn btn-dark"
              style={{ flex: 1 }}
              onClick={() => {
                onClose();
                onOpenSeatMap(event);
              }}
            >
              2D Map
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
