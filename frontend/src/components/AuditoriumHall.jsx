import React, { useMemo, useState } from 'react';
import { Eye, Layers, Sparkles, Ticket } from './Icons';

const ROWS = [
  { label: 'A', tier: 'VIP Front', mult: 1.5, cls: 'seat-open-vip' },
  { label: 'B', tier: 'VIP Front', mult: 1.5, cls: 'seat-open-vip' },
  { label: 'C', tier: 'Gold Main', mult: 1.2, cls: 'seat-open-gold' },
  { label: 'D', tier: 'Gold Main', mult: 1.2, cls: 'seat-open-gold' },
  { label: 'E', tier: 'Gold Main', mult: 1.2, cls: 'seat-open-gold' },
  { label: 'F', tier: 'Silver Balcony', mult: 1.0, cls: 'seat-open-silver' },
  { label: 'G', tier: 'Silver Balcony', mult: 1.0, cls: 'seat-open-silver' },
];

export default function AuditoriumHall({
  event,
  onHoldSeats,
  compact = false,
  holdingBusy = false,
}) {
  const [viewMode, setViewMode] = useState('hall'); // 'seat' | 'hall'
  const [selectedSeats, setSelectedSeats] = useState([]);

  const capacity = Number(event?.total_capacity || 98);
  const available = Number(event?.available_seats ?? capacity);
  const locked = Number(event?.active_holds || 0);
  const confirmed = Number(event?.confirmed_bookings || 0);
  const basePrice = Number(event?.ticket_price || 0);

  // Build deterministic 98-seat visual grid reflecting actual live inventory ratios
  const seatGrid = useMemo(() => {
    const totalVisual = 98; // 7 rows x 14 seats
    const bookedRatio = capacity > 0 ? Math.min(1, confirmed / capacity) : 0;
    const lockedRatio = capacity > 0 ? Math.min(1, locked / capacity) : 0;
    const bookedCount = Math.round(bookedRatio * totalVisual);
    const lockedCount = Math.round(lockedRatio * totalVisual);

    let index = 0;
    return ROWS.map((row) => {
      const left = [];
      const right = [];
      for (let col = 1; col <= 14; col++) {
        index += 1;
        const code = `${row.label}${col}`;
        let state = 'open';
        if (index <= bookedCount) state = 'booked';
        else if (index <= bookedCount + lockedCount) state = 'locked';

        const seatObj = {
          code,
          row: row.label,
          tier: row.tier,
          cls: row.cls,
          price: basePrice > 0 ? Math.round(basePrice * row.mult) : 0,
          state,
        };
        if (col <= 7) left.push(seatObj);
        else right.push(seatObj);
      }
      return { ...row, left, right };
    });
  }, [capacity, confirmed, locked, basePrice]);

  function toggleSeat(seat) {
    if (seat.state !== 'open') return;
    setSelectedSeats((prev) =>
      prev.includes(seat.code) ? prev.filter((s) => s !== seat.code) : prev.length >= 10 ? prev : [...prev, seat.code]
    );
  }

  const focusedSeat = selectedSeats[0] || 'A1';
  const openPercent = capacity > 0 ? Math.round((available / capacity) * 100) : 0;

  return (
    <div className="auditorium-shell">
      <div className="auditorium-topbar">
        <div className="view-pill-toggle">
          <button
            type="button"
            className={viewMode === 'seat' ? 'active' : ''}
            onClick={() => setViewMode('seat')}
          >
            <Eye size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            Seat POV
          </button>
          <button
            type="button"
            className={viewMode === 'hall' ? 'active' : ''}
            onClick={() => setViewMode('hall')}
          >
            <Layers size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
            3D Hall
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="badge-pill badge-amber" style={{ fontSize: '0.7rem' }}>
            {focusedSeat}
          </span>
          <span className="badge-pill badge-published" style={{ fontSize: '0.7rem' }}>
            {openPercent}% Open
          </span>
        </div>
      </div>

      {/* Stage Banner */}
      <div className="stage-banner">
        <div
          style={{
            fontSize: '0.68rem',
            fontWeight: 800,
            letterSpacing: '0.16em',
            color: 'var(--amber)',
            textTransform: 'uppercase',
            marginBottom: 4,
          }}
        >
          <Sparkles size={12} style={{ verticalAlign: '-2px', marginRight: 5 }} />
          {viewMode === 'seat' ? `STAGE VIEW FROM SEAT ${focusedSeat}` : 'LIVE AUDITORIUM STAGE'}
        </div>
        <div className="serif-display" style={{ fontSize: compact ? '1.05rem' : '1.25rem', fontWeight: 700 }}>
          {event?.name || 'Live Ticketed Showcase'}
        </div>
        <div className="stage-eq" aria-hidden="true">
          <span style={{ animationDelay: '0s' }} />
          <span style={{ animationDelay: '0.15s' }} />
          <span style={{ animationDelay: '0.3s' }} />
          <span style={{ animationDelay: '0.1s' }} />
          <span style={{ animationDelay: '0.25s' }} />
          <span style={{ animationDelay: '0.05s' }} />
          <span style={{ animationDelay: '0.2s' }} />
        </div>
      </div>

      {/* Interactive Seat Grid */}
      <div className="seat-grid-3d">
        <div className={`seat-grid-inner ${viewMode === 'hall' ? 'tilted' : ''}`}>
          {seatGrid.map((row) => (
            <div key={row.label} className="seat-row">
              <span className="seat-row-label">{row.label}</span>
              <div className="seat-block">
                {row.left.map((seat) => {
                  const isSelected = selectedSeats.includes(seat.code);
                  const stateCls = isSelected
                    ? 'seat-selected'
                    : seat.state === 'booked'
                    ? 'seat-booked'
                    : seat.state === 'locked'
                    ? 'seat-locked'
                    : seat.cls;
                  return (
                    <button
                      key={seat.code}
                      type="button"
                      disabled={seat.state !== 'open'}
                      title={`${seat.code} • ${seat.tier}${seat.price ? ` • ₹${seat.price}` : ' • Free'}`}
                      className={`seat-btn ${stateCls}`}
                      onClick={() => toggleSeat(seat)}
                    >
                      {seat.code.slice(1)}
                    </button>
                  );
                })}
              </div>
              <div style={{ width: 12 }} />
              <div className="seat-block">
                {row.right.map((seat) => {
                  const isSelected = selectedSeats.includes(seat.code);
                  const stateCls = isSelected
                    ? 'seat-selected'
                    : seat.state === 'booked'
                    ? 'seat-booked'
                    : seat.state === 'locked'
                    ? 'seat-locked'
                    : seat.cls;
                  return (
                    <button
                      key={seat.code}
                      type="button"
                      disabled={seat.state !== 'open'}
                      title={`${seat.code} • ${seat.tier}${seat.price ? ` • ₹${seat.price}` : ' • Free'}`}
                      className={`seat-btn ${stateCls}`}
                      onClick={() => toggleSeat(seat)}
                    >
                      {seat.code.slice(1)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer & Hold Bar */}
      <div className="auditorium-footer">
        <div className="legend-row">
          <span>
            <i className="legend-dot" style={{ background: '#f59e0b' }} />
            VIP (A–B)
          </span>
          <span>
            <i className="legend-dot" style={{ background: '#10b981' }} />
            Gold (C–E)
          </span>
          <span>
            <i className="legend-dot" style={{ background: '#0ea5e9' }} />
            Silver (F–G)
          </span>
          <span>
            <i className="legend-dot" style={{ background: 'rgba(148,163,184,0.45)' }} />
            Booked
          </span>
        </div>
        <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-soft)' }}>
          {available} open • {locked} locked • {confirmed} booked
        </div>
      </div>

      {onHoldSeats && (
        <div
          style={{
            marginTop: 14,
            padding: '10px 14px',
            borderRadius: 14,
            background: 'var(--bg-input)',
            border: '1px solid var(--border)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ fontSize: '0.82rem' }}>
            {selectedSeats.length > 0 ? (
              <>
                <strong style={{ color: 'var(--emerald-bright)' }}>
                  {selectedSeats.length} seat(s) selected:
                </strong>{' '}
                <span className="mono">{selectedSeats.join(', ')}</span>
              </>
            ) : (
              <span style={{ color: 'var(--text-muted)' }}>
                Click seats above to lock up to 10 seats for 120 seconds
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-emerald btn-sm"
            disabled={holdingBusy || available === 0}
            onClick={() => {
              const count = selectedSeats.length > 0 ? selectedSeats.length : 1;
              onHoldSeats(event, count, selectedSeats);
              setSelectedSeats([]);
            }}
          >
            <Ticket size={14} />
            {holdingBusy
              ? 'Locking...'
              : selectedSeats.length > 0
              ? `Lock ${selectedSeats.length} Seat${selectedSeats.length > 1 ? 's' : ''}`
              : 'Quick Lock 1 Seat'}
          </button>
        </div>
      )}
    </div>
  );
}
