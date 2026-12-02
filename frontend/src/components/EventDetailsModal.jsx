function toIcsDate(dateInput) {
  const d = new Date(dateInput || Date.now());
  return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

export default function EventDetailsModal({
  event,
  isSaved,
  onToggleSave,
  onOpenSeatMap,
  onOpenLedger,
  onClose,
  notify,
}) {
  const startDate = event.event_date || event.created_at;
  const endDate = new Date(new Date(startDate).getTime() + 2 * 60 * 60 * 1000);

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

  const handleCopySummary = async () => {
    const text = `${event.name} (${event.category || 'Event'})\nDate: ${new Date(
      startDate
    ).toLocaleString()}\nVenue: ${event.venue || 'Main Auditorium'}\nSeats Left: ${
      event.available_seats
    }/${event.total_capacity}`;
    try {
      await navigator.clipboard.writeText(text);
      notify('success', 'Event details copied to clipboard!');
    } catch {
      notify('info', text);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="badge badge-available" style={{ marginBottom: '0.45rem' }}>
              {event.category || 'Concerts'}
            </span>
            <h3>{event.name}</h3>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.35rem 0.65rem' }}
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div className="stack" style={{ gap: '0.75rem', marginBottom: '1rem' }}>
          <div className="idempotency-note" style={{ marginBottom: 0 }}>
            <div>
              <strong>Date &amp; Time:</strong> {new Date(startDate).toLocaleString()}
            </div>
            <div style={{ marginTop: '0.35rem' }}>
              <strong>Venue:</strong> {event.venue || 'Main Auditorium'}
            </div>
            <div style={{ marginTop: '0.35rem' }}>
              <strong>Organizer:</strong> {event.organizer_name || 'Organizer'}
            </div>
            {event.description && (
              <div style={{ marginTop: '0.5rem', lineHeight: 1.45 }}>
                <strong>About:</strong> {event.description}
              </div>
            )}
          </div>

          <div className="metrics-grid" style={{ marginTop: 0 }}>
            <div className="seat-box" style={{ padding: '0.55rem' }}>
              <div className="metric-val">{event.total_capacity}</div>
              <div className="metric-label">Capacity</div>
            </div>
            <div className="seat-box" style={{ padding: '0.55rem' }}>
              <div className="metric-val" style={{ color: 'var(--primary)' }}>
                {event.available_seats}
              </div>
              <div className="metric-label">Available</div>
            </div>
            <div className="seat-box" style={{ padding: '0.55rem' }}>
              <div className="metric-val" style={{ color: 'var(--warning)' }}>
                {event.active_holds}
              </div>
              <div className="metric-label">Held</div>
            </div>
            <div className="seat-box" style={{ padding: '0.55rem' }}>
              <div className="metric-val" style={{ color: 'var(--success)' }}>
                {event.confirmed_bookings}
              </div>
              <div className="metric-label">Booked</div>
            </div>
          </div>
        </div>

        <div className="modal-actions" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={onToggleSave}>
            {isSaved ? 'Saved' : 'Save Event'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleCopySummary}>
            Copy Info
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleDownloadIcs}>
            Add to Calendar (.ics)
          </button>
        </div>

        <div className="modal-actions" style={{ marginTop: '0.65rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onClose();
              onOpenLedger(event);
            }}
          >
            Reconcile Ledger
          </button>
          {event.available_seats > 0 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onClose();
                onOpenSeatMap(event);
              }}
            >
              Open Seat Map
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
