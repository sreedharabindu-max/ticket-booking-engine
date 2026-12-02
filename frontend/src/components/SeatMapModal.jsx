import { useState } from 'react';

export default function SeatMapModal({ event, onHoldSeats, onClose }) {
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const displayTotal = Math.min(event.total_capacity, 120);
  const confirmedCount = Math.min(event.confirmed_bookings, displayTotal);
  const heldCount = Math.min(event.active_holds, Math.max(0, displayTotal - confirmedCount));

  const toggleSeat = (seatNum) => {
    setSelectedSeats((prev) =>
      prev.includes(seatNum) ? prev.filter((s) => s !== seatNum) : [...prev, seatNum]
    );
  };

  const handleConfirmHold = async () => {
    if (selectedSeats.length === 0) return;
    setSubmitting(true);
    try {
      await onHoldSeats(event, selectedSeats.length);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card wide">
        <div className="modal-header">
          <div>
            <h3>Interactive Seat Map &mdash; {event.name}</h3>
            <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Click any available seats to lock them under an atomic 2-minute hold.
              {event.total_capacity > 120 && ' (Showing first 120 seats)'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-dark"
            style={{ padding: '0.35rem 0.65rem' }}
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div className="hall-legend" style={{ marginBottom: '0.85rem' }}>
          <span>
            <span className="dot" style={{ background: '#10b981' }} />
            Available ({event.available_seats})
          </span>
          <span>
            <span className="dot" style={{ background: 'var(--pink)' }} />
            Selected ({selectedSeats.length})
          </span>
          <span>
            <span className="dot" style={{ background: '#f59e0b' }} />
            Active Hold ({event.active_holds})
          </span>
          <span>
            <span className="dot" style={{ background: '#64748b' }} />
            Confirmed ({event.confirmed_bookings})
          </span>
        </div>

        <div className="stage-box flat" style={{ maxWidth: '100%', padding: '0.55rem' }}>
          <div className="stage-tag">STAGE / MAIN VENUE</div>
        </div>

        <div className="seat-map-grid">
          {Array.from({ length: displayTotal }, (_, i) => {
            const seatNum = i + 1;
            let status = 'available';
            if (i < confirmedCount) status = 'confirmed';
            else if (i < confirmedCount + heldCount) status = 'held';

            const isSelected = status === 'available' && selectedSeats.includes(seatNum);

            return (
              <button
                key={seatNum}
                type="button"
                disabled={status !== 'available'}
                className={`seat-tile ${isSelected ? 'selected' : status}`}
                onClick={() => toggleSeat(seatNum)}
                title={
                  status === 'confirmed'
                    ? `Seat S${seatNum}: Confirmed`
                    : status === 'held'
                      ? `Seat S${seatNum}: Active Hold`
                      : `Seat S${seatNum}: Click to select`
                }
              >
                S{seatNum}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: '0.65rem' }}>
          <button type="button" className="btn btn-dark" style={{ flex: 1 }} onClick={() => setSelectedSeats([])}>
            Clear Selection
          </button>
          <button
            type="button"
            className="btn btn-pink"
            style={{ flex: 1 }}
            disabled={selectedSeats.length === 0 || submitting}
            onClick={handleConfirmHold}
          >
            {submitting
              ? 'Locking Seats...'
              : selectedSeats.length === 0
                ? 'Select Seats Above'
                : `Hold ${selectedSeats.length} ${selectedSeats.length === 1 ? 'Seat' : 'Seats'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
