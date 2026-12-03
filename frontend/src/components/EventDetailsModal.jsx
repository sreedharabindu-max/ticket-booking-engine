import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Check, Copy, FileSearch, Lock, MapPin, Minus, Plus, Ticket, X } from './Icons';
import { buildEventShareUrl, downloadEventIcs, formatLocalDateTime } from '../utils/dateFormat';
import EventCoverImg from './EventCoverImg';

const ROW_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const SEATS_PER_ROW = 16;

export default function EventDetailsModal({
  event,
  isWaitlisted = false,
  isAuthenticated = false,
  holdError = '',
  onClose,
  onHoldSeats,
  onToggleWaitlist,
  onOpenLedger,
  onRequireAuth,
  holdingBusy = false,
}) {
  const [selectedCodes, setSelectedCodes] = useState([]);
  const [manualCount, setManualCount] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);

  const eventId = event?.id ?? null;
  const capacity = Math.max(1, Number(event?.total_capacity ?? 128));
  const available = Math.max(0, Number(event?.available_seats ?? 0));
  const held = Math.max(0, Number(event?.active_holds ?? 0));
  const booked = Math.max(0, Number(event?.confirmed_bookings ?? 0));
  const unitPrice = Math.max(0, Number(event?.ticket_price ?? 0));

  useEffect(() => {
    setSelectedCodes([]);
    setManualCount(1);
  }, [eventId]);

  // All hooks MUST run unconditionally before any early return
  const gridRows = useMemo(() => {
    const totalVisual = ROW_LABELS.length * SEATS_PER_ROW;
    const bookedSlots = capacity > 0 ? Math.round((booked / capacity) * totalVisual) : 0;
    const heldSlots = capacity > 0 ? Math.round((held / capacity) * totalVisual) : 0;

    let idx = 0;
    return ROW_LABELS.map((row) => {
      const seats = [];
      for (let num = 1; num <= SEATS_PER_ROW; num += 1) {
        idx += 1;
        const code = `${row}${num}`;
        let status = 'open';
        if (idx <= bookedSlots) status = 'booked';
        else if (idx <= bookedSlots + heldSlots) status = 'held';
        seats.push({ code, row, num, status });
      }
      return { row, seats };
    });
  }, [capacity, booked, held]);

  if (!event) return null;

  const effectiveCount = selectedCodes.length > 0 ? selectedCodes.length : manualCount;
  const maxSelectable = Math.max(1, Math.min(10, available || 1));

  function toggleSeat(seat) {
    if (seat.status !== 'open') return;
    setSelectedCodes((prev) => {
      if (prev.includes(seat.code)) return prev.filter((c) => c !== seat.code);
      if (prev.length >= maxSelectable) return prev;
      return [...prev, seat.code];
    });
  }

  function downloadIcs() {
    downloadEventIcs(event || {});
  }

  async function handleCopyShareLink() {
    try {
      const shareUrl = buildEventShareUrl(event?.id);
      if (shareUrl && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <EventCoverImg
              event={event}
              className="modal-cover-thumb"
              style={{ width: 92, height: 66 }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                <span className="badge-pill badge-cyan">{event?.category || 'General'}</span>
                <span className="badge-pill badge-amber">
                  {unitPrice > 0 ? `₹${unitPrice.toLocaleString('en-IN')} / seat` : 'Free'}
                </span>
                <span className={`badge-pill ${available > 0 ? 'badge-emerald' : 'badge-danger'}`}>
                  {available} / {capacity} Available
                </span>
              </div>
              <h2 className="display-font" style={{ margin: '0 0 4px', fontSize: '1.45rem' }}>
                {event?.name || 'Untitled Event'}
              </h2>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <MapPin size={14} color="var(--emerald-bright)" />
                {event?.venue || 'Main Auditorium'} • {formatLocalDateTime(event?.event_date)}
              </div>
            </div>
          </div>

          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {/* Interactive Theater Seat Grid + Selection Summary */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.55fr 0.95fr', gap: 18, alignItems: 'start' }}>
          <div className="seat-grid-card" style={{ overflowX: 'auto' }}>
            <div className="screen-arc" />
            <div
              className="mono"
              style={{ textAlign: 'center', fontSize: '0.68rem', color: 'var(--cyan-bright)', marginBottom: 14, letterSpacing: '0.16em' }}
            >
              STAGE THIS WAY
            </div>

            {gridRows.map(({ row, seats }) => (
              <div key={row} className="theater-row">
                <span className="theater-row-tag">{row}</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(seats ?? []).map((seat) => {
                    const isSelected = selectedCodes.includes(seat.code);
                    const cls = isSelected ? 'selected' : seat.status;
                    return (
                      <button
                        key={seat.code}
                        type="button"
                        disabled={seat.status !== 'open'}
                        title={`Seat ${seat.code} (${seat.status})`}
                        className={`seat-node ${cls}`}
                        onClick={() => toggleSeat(seat)}
                      >
                        {seat.num}
                      </button>
                    );
                  })}
                </div>
                <span className="theater-row-tag">{row}</span>
              </div>
            ))}

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: 16,
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid var(--border)',
                fontSize: '0.76rem',
                color: 'var(--text-soft)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className="seat-node open" style={{ width: 13, height: 13 }} /> Open
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className="seat-node held" style={{ width: 13, height: 13 }} /> Held
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className="seat-node booked" style={{ width: 13, height: 13 }} /> Booked
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className="seat-node selected" style={{ width: 13, height: 13 }} /> Selected
              </span>
            </div>
          </div>

          {/* Right Action & Quantity Panel */}
          <div className="glass-panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--cyan-bright)', letterSpacing: '0.08em' }}>
              RESERVATION SELECTION
            </div>

            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>Selected Seats</div>
              <div className="mono" style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text)' }}>
                {selectedCodes.length > 0
                  ? selectedCodes.join(', ')
                  : `Auto-Assign Best ${manualCount} Open Seat${manualCount > 1 ? 's' : ''}`}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                Seat Quantity Stepper (- / +)
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={effectiveCount <= 1}
                  onClick={() => {
                    if (selectedCodes.length > 0) setSelectedCodes((p) => p.slice(0, -1));
                    else setManualCount((n) => Math.max(1, n - 1));
                  }}
                >
                  <Minus size={14} />
                </button>
                <span className="mono" style={{ fontSize: '1.1rem', fontWeight: 800, minWidth: 28, textAlign: 'center' }}>
                  {effectiveCount}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={effectiveCount >= maxSelectable}
                  onClick={() => {
                    if (selectedCodes.length > 0) setSelectedCodes([]);
                    setManualCount((n) => Math.min(maxSelectable, n + 1));
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'var(--bg-inset)',
                border: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Estimated Fare</span>
              <span className="mono" style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--emerald-bright)' }}>
                {unitPrice > 0 ? `₹${(unitPrice * effectiveCount).toLocaleString('en-IN')}` : 'Free'}
              </span>
            </div>

            {holdError && (
              <div
                role="alert"
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--danger-soft)',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  color: '#fca5a5',
                  fontSize: '0.8rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <span>{holdError}</span>
                {!isAuthenticated && onRequireAuth && (
                  <button type="button" className="btn btn-aurora btn-sm" onClick={onRequireAuth}>
                    Sign In / Continue with Google
                  </button>
                )}
              </div>
            )}

            {available > 0 ? (
              <button
                type="button"
                className="btn btn-aurora"
                disabled={holdingBusy}
                onClick={() => onHoldSeats && onHoldSeats(event, effectiveCount, selectedCodes)}
              >
                <Lock size={15} />
                {holdingBusy
                  ? 'Acquiring G1 Row Lock...'
                  : `Lock Seats (120s) • ${effectiveCount} Seat${effectiveCount > 1 ? 's' : ''}`}
              </button>
            ) : (
              <button
                type="button"
                className={`btn ${isWaitlisted ? 'btn-danger-glass' : 'btn-cyan-solid'}`}
                onClick={() => onToggleWaitlist && onToggleWaitlist(event)}
              >
                <Ticket size={15} />
                {isWaitlisted ? 'Leave Priority Waitlist' : 'Join Priority Waitlist'}
              </button>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-glass btn-sm" style={{ flex: 1 }} onClick={downloadIcs}>
                <CalendarPlus size={13} /> Add .ics
              </button>
              <button type="button" className="btn btn-glass btn-sm" style={{ flex: 1 }} onClick={handleCopyShareLink}>
                {copiedLink ? <Check size={13} color="var(--emerald-bright)" /> : <Copy size={13} />}
                {copiedLink ? 'Copied Link' : 'Copy Event Link'}
              </button>
              <button
                type="button"
                className="btn btn-glass btn-sm"
                style={{ flex: 1 }}
                onClick={() => onOpenLedger && onOpenLedger(event)}
              >
                <FileSearch size={13} /> G5 Ledger
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
