import React, { useState } from 'react';
import { CalendarPlus, ChevronDown, Clock, QrCode, RefreshCw, Send, Ticket, Zap } from './Icons';
import CountdownTimer from './CountdownTimer';
import { downloadEventIcs, formatLocalDateTime } from '../utils/dateFormat';
import EventCoverImg from './EventCoverImg';

function ActiveHoldRow({ hold, busyId, onExtendHold, onCancelHold, onOpenHoldModal, onRefresh }) {
  const [secondsLeft, setSecondsLeft] = useState(120);
  const canExtend = secondsLeft > 0 && secondsLeft < 30 && Number(hold.extended_count || 0) === 0;

  return (
    <div
      style={{
        padding: 14,
        borderRadius: 14,
        background: 'var(--bg-inset)',
        border: '1px solid rgba(245, 158, 11, 0.25)',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <div>
        <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{hold.event_name}</div>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
          Hold ID: <span className="mono">{String(hold.id).slice(0, 12)}</span> • {hold.seats_count} seat(s) •{' '}
          {formatLocalDateTime(hold.event_date)} • Time Left:{' '}
          <span className="mono" style={{ color: 'var(--amber)', fontWeight: 800 }}>
            <CountdownTimer expiresAt={hold.expires_at} onTick={setSecondsLeft} onExpire={onRefresh} />
          </span>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {canExtend && (
          <button
            type="button"
            className="btn btn-glass btn-sm"
            disabled={busyId === hold.id}
            onClick={() => onExtendHold(hold)}
          >
            <RefreshCw size={13} /> Extend Hold (+60s)
          </button>
        )}
        <button
          type="button"
          className="btn btn-danger-glass btn-sm"
          disabled={busyId === hold.id}
          onClick={() => onCancelHold(hold)}
        >
          Release Hold
        </button>
        <button
          type="button"
          className="btn btn-aurora btn-sm"
          disabled={busyId === hold.id || secondsLeft <= 0}
          onClick={() => onOpenHoldModal(hold)}
        >
          Confirm
        </button>
      </div>
    </div>
  );
}

export default function MyBookingsPage({
  activeHolds,
  pastHolds,
  confirmedBookings,
  cancelledBookings,
  onOpenHoldModal,
  onCancelHold,
  onExtendHold,
  onCancelBooking,
  onTransferBooking,
  onOpenTicket,
  onOpenTesterDrawer,
  onRefresh,
  busyId,
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [transferringId, setTransferringId] = useState(null);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [transferError, setTransferError] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);

  async function handleTransferSubmit(e, bookingId) {
    e.preventDefault();
    if (!onTransferBooking || !recipientEmail.trim()) return;
    setTransferError('');
    setTransferBusy(true);
    try {
      await onTransferBooking(bookingId, recipientEmail.trim());
      setTransferringId(null);
      setRecipientEmail('');
    } catch (err) {
      setTransferError(err.message || 'Transfer failed');
    } finally {
      setTransferBusy(false);
    }
  }

  return (
    <div className="sl-container">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div>
          <h1 className="display-font" style={{ margin: '0 0 4px', fontSize: '1.85rem' }}>
            My Bookings & Active Seat Locks
          </h1>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Manage 120s holds, download calendar invites, transfer tickets safely (G4), or cancel seats atomically.
          </p>
        </div>
        {onOpenTesterDrawer && (
          <button type="button" className="btn btn-aurora btn-sm" onClick={onOpenTesterDrawer}>
            <Zap size={14} /> Open Live G1–G5 Concurrency Tester
          </button>
        )}
      </div>

      {/* Summary Counters */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 14,
          marginBottom: 22,
        }}
      >
        <div
          className="glass-panel"
          style={{ borderColor: 'rgba(6, 182, 212, 0.36)', background: 'rgba(6, 182, 212, 0.08)' }}
        >
          <div style={{ fontSize: '0.8rem', color: 'var(--cyan-bright)', fontWeight: 600 }}>Active Holds</div>
          <div className="display-font" style={{ fontSize: '1.9rem', fontWeight: 700, marginTop: 4 }}>
            {activeHolds.length} Holds
          </div>
        </div>

        <div
          className="glass-panel"
          style={{ borderColor: 'rgba(16, 185, 129, 0.4)', background: 'rgba(16, 185, 129, 0.1)' }}
        >
          <div style={{ fontSize: '0.8rem', color: 'var(--emerald-bright)', fontWeight: 600 }}>Confirmed Bookings</div>
          <div className="display-font" style={{ fontSize: '1.9rem', fontWeight: 700, marginTop: 4 }}>
            {confirmedBookings.length} Bookings
          </div>
        </div>

        <div className="glass-panel">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Cancelled / Expired</div>
          <div className="display-font" style={{ fontSize: '1.9rem', fontWeight: 700, marginTop: 4 }}>
            {cancelledBookings.length + pastHolds.length}
          </div>
        </div>
      </div>

      {/* Active Holds List */}
      <div className="glass-panel" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Clock size={18} color="var(--amber)" />
            <h2 className="display-font" style={{ margin: 0, fontSize: '1.16rem' }}>
              Active Holds ({activeHolds.length})
            </h2>
          </div>
          <span className="badge-pill badge-amber mono">G2 • Extendable under 30s</span>
        </div>

        {activeHolds.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            No active holds running. Pick an event in Explore to lock seats for 120 seconds.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {activeHolds.map((hold) => (
              <ActiveHoldRow
                key={hold.id}
                hold={hold}
                busyId={busyId}
                onExtendHold={onExtendHold}
                onCancelHold={onCancelHold}
                onOpenHoldModal={onOpenHoldModal}
                onRefresh={onRefresh}
              />
            ))}
          </div>
        )}
      </div>

      {/* Confirmed Bookings */}
      <div className="glass-panel" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Ticket size={18} color="var(--emerald-bright)" />
            <h2 className="display-font" style={{ margin: 0, fontSize: '1.16rem' }}>
              Confirmed Bookings ({confirmedBookings.length})
            </h2>
          </div>
          <span className="badge-pill badge-emerald mono">G4 • OWNER PROTECTED</span>
        </div>

        {confirmedBookings.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            You have no confirmed bookings yet. Confirm an active hold to generate your QR E-Ticket Pass.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {confirmedBookings.map((b) => {
              const totalPaid = Number(b.ticket_price || 0) * Number(b.seats_count || 1);
              const checkedIn = Boolean(b.checked_in_at);
              const isTransferOpen = transferringId === b.id;

              return (
                <div
                  key={b.id}
                  style={{
                    padding: 15,
                    borderRadius: 14,
                    background: 'var(--bg-inset)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <div
                        style={{
                          position: 'relative',
                          width: 92,
                          height: 64,
                          borderRadius: 12,
                          overflow: 'hidden',
                          border: '1px solid rgba(6, 182, 212, 0.3)',
                          flexShrink: 0,
                          background: '#090d16',
                        }}
                      >
                        <EventCoverImg
                          event={b}
                          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '1rem' }}>{b.event_name}</strong>
                          <span
                            className={`badge-pill ${checkedIn ? 'badge-cyan' : 'badge-emerald'}`}
                            style={{ fontSize: '0.68rem' }}
                          >
                            {checkedIn ? 'CHECKED IN' : 'CONFIRMED'}
                          </span>
                        </div>
                        <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--cyan-bright)' }}>
                          Booking ID: {b.id} • Hold ID: {b.hold_id || '—'}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {formatLocalDateTime(b.event_date)} • {b.seats_count} seat(s) •{' '}
                          {b.event_venue || b.venue || 'Main Auditorium'} •{' '}
                          {totalPaid > 0 ? `₹${totalPaid.toLocaleString('en-IN')}` : 'Free Pass'}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-aurora btn-sm"
                        onClick={() => onOpenTicket(b)}
                      >
                        <QrCode size={14} /> View QR E-Ticket Pass
                      </button>
                      <button
                        type="button"
                        className="btn btn-glass btn-sm"
                        onClick={() =>
                          downloadEventIcs({
                            name: b.event_name,
                            venue: b.event_venue || b.venue,
                            event_date: b.event_date,
                          })
                        }
                      >
                        <CalendarPlus size={14} /> Add to Calendar (.ics)
                      </button>
                      {!checkedIn && onTransferBooking && (
                        <button
                          type="button"
                          className="btn btn-glass btn-sm"
                          onClick={() => {
                            setTransferError('');
                            setTransferringId(isTransferOpen ? null : b.id);
                          }}
                        >
                          <Send size={13} /> Transfer
                        </button>
                      )}
                      {!checkedIn && (
                        <button
                          type="button"
                          className="btn btn-danger-glass btn-sm"
                          disabled={busyId === b.id}
                          onClick={() => onCancelBooking(b.id)}
                        >
                          {busyId === b.id ? 'Cancelling...' : 'Cancel Booking'}
                        </button>
                      )}
                    </div>
                  </div>

                  {isTransferOpen && (
                    <form
                      onSubmit={(e) => handleTransferSubmit(e, b.id)}
                      style={{
                        paddingTop: 10,
                        borderTop: '1px solid var(--border)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <input
                        className="sl-input"
                        style={{ flex: '1 1 240px', padding: '8px 12px', fontSize: '0.82rem' }}
                        type="email"
                        required
                        placeholder="Recipient registered email (e.g. friend@gmail.com)"
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                      />
                      <button type="submit" className="btn btn-aurora btn-sm" disabled={transferBusy}>
                        {transferBusy ? 'Transferring...' : 'Confirm Transfer'}
                      </button>
                      {transferError && (
                        <span style={{ fontSize: '0.78rem', color: '#fca5a5', width: '100%' }}>
                          {transferError}
                        </span>
                      )}
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible History */}
      <div className="glass-panel">
        <button
          type="button"
          onClick={() => setHistoryOpen((o) => !o)}
          style={{
            width: '100%',
            background: 'none',
            border: 'none',
            color: 'var(--text)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            cursor: 'pointer',
            padding: 0,
          }}
        >
          <span className="display-font" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
            Expired Hold & Cancelled History ({pastHolds.length + cancelledBookings.length})
          </span>
          <ChevronDown
            size={18}
            style={{ transform: historyOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }}
          />
        </button>

        {historyOpen && (
          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {pastHolds.length === 0 && cancelledBookings.length === 0 ? (
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No expired or cancelled items yet.</div>
            ) : (
              <>
                {cancelledBookings.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--bg-inset)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.8rem',
                    }}
                  >
                    <span>
                      {c.event_name} ({c.seats_count} seat{c.seats_count > 1 ? 's' : ''})
                    </span>
                    <span className="badge-pill badge-danger">CANCELLED (Seats Returned)</span>
                  </div>
                ))}
                {pastHolds.map((h) => (
                  <div
                    key={h.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--bg-inset)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.8rem',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <span>
                      {h.event_name} ({h.seats_count} seat{h.seats_count > 1 ? 's' : ''})
                    </span>
                    <span className="mono">{h.status}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
