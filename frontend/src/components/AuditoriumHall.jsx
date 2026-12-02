import { useMemo, useState } from 'react';

const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

export default function AuditoriumHall({
  event,
  onHoldSeats,
  onClosePreview,
  compact = false,
}) {
  const [viewMode, setViewMode] = useState('hall');
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [holding, setHolding] = useState(false);

  const sampleEvent = event || {
    id: 'preview',
    name: 'Hyderabad Indie Symphony Night',
    total_capacity: 98,
    available_seats: 90,
    active_holds: 2,
    confirmed_bookings: 6,
  };

  const seatGrid = useMemo(() => {
    const cap = Math.min(Math.max(sampleEvent.total_capacity, 1), 98);
    const booked = Math.min(sampleEvent.confirmed_bookings || 0, cap);
    const held = Math.min(sampleEvent.active_holds || 0, Math.max(0, cap - booked));

    const cols = cap <= 28 ? 8 : cap <= 56 ? 10 : 14;
    const rows = [];
    let index = 0;

    for (let r = 0; r < ROW_LETTERS.length && index < cap; r += 1) {
      const rowSeats = [];
      for (let c = 1; c <= cols && index < cap; c += 1) {
        let status = 'open';
        if (index < booked) status = 'booked';
        else if (index < booked + held) status = 'held';
        rowSeats.push({
          code: `${ROW_LETTERS[r]}${c}`,
          num: c,
          status,
        });
        index += 1;
      }
      rows.push({ letter: ROW_LETTERS[r], seats: rowSeats, half: Math.ceil(cols / 2) });
    }
    return rows;
  }, [sampleEvent.total_capacity, sampleEvent.confirmed_bookings, sampleEvent.active_holds]);

  const openPct =
    sampleEvent.total_capacity > 0
      ? Math.round((sampleEvent.available_seats / sampleEvent.total_capacity) * 100)
      : 0;

  const toggleSeat = (code) => {
    setSelectedSeats((prev) =>
      prev.includes(code) ? prev.filter((s) => s !== code) : [...prev, code]
    );
  };

  const handleLockSelected = async () => {
    if (!onHoldSeats || selectedSeats.length === 0 || !event) return;
    setHolding(true);
    try {
      await onHoldSeats(event, selectedSeats.length);
      setSelectedSeats([]);
    } finally {
      setHolding(false);
    }
  };

  return (
    <div className="hall-panel">
      <div className="hall-panel-top">
        <div className="hall-toggle">
          <button
            type="button"
            className={viewMode === 'seat' ? 'active' : ''}
            onClick={() => setViewMode('seat')}
          >
            Seat
          </button>
          <button
            type="button"
            className={viewMode === 'hall' ? 'active' : ''}
            onClick={() => setViewMode('hall')}
          >
            Hall
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <span className="badge badge-pink" style={{ background: 'var(--pink)', color: '#fff' }}>
            {selectedSeats.length > 0 ? selectedSeats[0] : 'A1'}
          </span>
          <span className="badge badge-published">{openPct}% Open</span>
        </div>
      </div>

      <div className={`stage-box ${viewMode === 'seat' ? 'flat' : ''}`}>
        <div className="stage-tag">&#10022; 3D STAGE EXPERIENCE</div>
        <div className="stage-title">{sampleEvent.name}</div>
        <div className="stage-eq" aria-hidden="true">
          <span style={{ height: '6px' }} />
          <span style={{ height: '12px' }} />
          <span style={{ height: '9px' }} />
          <span style={{ height: '14px' }} />
          <span style={{ height: '8px' }} />
          <span style={{ height: '11px' }} />
        </div>
      </div>

      <div className="auditorium-rows">
        {seatGrid.map((row) => (
          <div key={row.letter} className="auditorium-row">
            <span className="row-label">{row.letter}</span>
            {row.seats.map((seat, idx) => {
              const isSelected = selectedSeats.includes(seat.code);
              return (
                <span key={seat.code} style={{ display: 'inline-flex', alignItems: 'center' }}>
                  {idx === row.half && <span className="aisle-gap" />}
                  <button
                    type="button"
                    disabled={seat.status !== 'open'}
                    className={`seat-node ${isSelected ? 'selected' : seat.status}`}
                    onClick={() => toggleSeat(seat.code)}
                    title={`Seat ${seat.code} (${seat.status})`}
                  >
                    {seat.num}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>

      <div className="hall-footer-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span
            style={{
              background: '#10b981',
              color: '#064e3b',
              fontWeight: 800,
              fontSize: '0.6rem',
              padding: '2px 7px',
              borderRadius: '4px',
            }}
          >
            EXIT
          </span>
          <span>
            {sampleEvent.available_seats} open &bull; {sampleEvent.active_holds} locked &bull;{' '}
            {sampleEvent.confirmed_bookings} booked
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          {selectedSeats.length > 0 && onHoldSeats && event && (
            <button
              type="button"
              className="btn btn-pink"
              style={{ padding: '0.3rem 0.75rem', fontSize: '0.72rem' }}
              disabled={holding}
              onClick={handleLockSelected}
            >
              {holding ? 'Locking...' : `Hold ${selectedSeats.length} Seat(s)`}
            </button>
          )}
          {onClosePreview && !compact && (
            <button
              type="button"
              className="btn btn-dark"
              style={{ padding: '0.28rem 0.7rem', fontSize: '0.72rem' }}
              onClick={onClosePreview}
            >
              Explore All
            </button>
          )}
        </div>
      </div>

      <div className="hall-legend">
        <span>
          <span className="dot" style={{ background: '#10b981' }} />
          Open
        </span>
        <span>
          <span className="dot" style={{ background: '#f59e0b' }} />
          Locked (Hold)
        </span>
        <span>
          <span className="dot" style={{ background: '#64748b' }} />
          Booked
        </span>
      </div>
    </div>
  );
}
