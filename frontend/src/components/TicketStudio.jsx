import { useMemo, useState } from 'react';

const ZONES = [
  { name: 'VIP Front', rows: ['A', 'B'], desc: 'Closest to stage / podium' },
  { name: 'Main Floor', rows: ['C', 'D', 'E'], desc: 'Central sightlines' },
  { name: 'Balcony Tier', rows: ['F', 'G'], desc: 'Elevated panoramic view' },
];

export default function TicketStudio({
  events = [],
  selectedEventId,
  onSelectEventId,
  onHoldSeats,
  compact = false,
}) {
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [holding, setHolding] = useState(false);

  const event = useMemo(
    () => events.find((e) => e.id === selectedEventId) || events[0] || null,
    [events, selectedEventId]
  );

  const zoneData = useMemo(() => {
    if (!event) return [];
    const cap = Math.min(Math.max(event.total_capacity, 1), 84);
    const booked = Math.min(event.confirmed_bookings || 0, cap);
    const held = Math.min(event.active_holds || 0, Math.max(0, cap - booked));
    const perRow = cap <= 21 ? 6 : cap <= 49 ? 8 : 12;

    let idx = 0;
    return ZONES.map((zone) => {
      const seats = [];
      for (const row of zone.rows) {
        for (let c = 1; c <= perRow && idx < cap; c += 1) {
          let status = 'open';
          if (idx < booked) status = 'booked';
          else if (idx < booked + held) status = 'held';
          seats.push({ code: `${row}${c}`, status });
          idx += 1;
        }
      }
      return { ...zone, seats };
    }).filter((z) => z.seats.length > 0);
  }, [event]);

  if (!event) {
    return (
      <div className="bento-card" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
        No events available yet. Create an event first to inspect seat zones.
      </div>
    );
  }

  const toggleSeat = (code) => {
    setSelectedSeats((prev) =>
      prev.includes(code) ? prev.filter((s) => s !== code) : [...prev, code]
    );
  };

  const handleLock = async () => {
    if (selectedSeats.length === 0) return;
    setHolding(true);
    try {
      await onHoldSeats(event, selectedSeats.length);
      setSelectedSeats([]);
    } finally {
      setHolding(false);
    }
  };

  return (
    <div className="stack">
      {!compact && (
        <div className="bento-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <span className="tag-pill tag-cobalt">Ticket Studio &bull; Zone Seat Picker</span>
              <h2 style={{ margin: '0.45rem 0 0.2rem' }}>{event.name}</h2>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                {event.venue || 'Main Auditorium'} &bull; {event.available_seats} of{' '}
                {event.total_capacity} seats open
              </div>
            </div>
            <select
              aria-label="Select event for zone map"
              value={event.id}
              onChange={(e) => {
                onSelectEventId(e.target.value);
                setSelectedSeats([]);
              }}
              style={{ minWidth: '240px' }}
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({ev.available_seats}/{ev.total_capacity} open)
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div>
        {zoneData.map((zone) => (
          <div key={zone.name} className="zone-card">
            <div className="zone-header">
              <span>{zone.name}</span>
              <span>{zone.desc}</span>
            </div>
            <div className="zone-seats">
              {zone.seats.map((seat) => {
                const isSelected = selectedSeats.includes(seat.code);
                return (
                  <button
                    key={seat.code}
                    type="button"
                    disabled={seat.status !== 'open'}
                    className={`seat-sq ${isSelected ? 'selected' : seat.status}`}
                    onClick={() => toggleSeat(seat.code)}
                    title={`${zone.name} • Seat ${seat.code} (${seat.status})`}
                  >
                    {seat.code}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.65rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {selectedSeats.length === 0 ? (
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Click green seats above to build your selection
            </span>
          ) : (
            selectedSeats.map((code) => (
              <span key={code} className="tag-pill tag-cobalt">
                {code}
              </span>
            ))
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {selectedSeats.length > 0 && (
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '0.42rem 0.75rem', fontSize: '0.78rem' }}
              onClick={() => setSelectedSeats([])}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            className="btn btn-cobalt"
            disabled={selectedSeats.length === 0 || holding || event.available_seats === 0}
            onClick={handleLock}
          >
            {holding
              ? 'Locking...'
              : selectedSeats.length === 0
                ? 'Select Seats'
                : `Lock ${selectedSeats.length} Seat(s) (120s)`}
          </button>
        </div>
      </div>
    </div>
  );
}
