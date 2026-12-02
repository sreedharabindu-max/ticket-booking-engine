import React, { useState } from 'react';
import { ChevronDown, Clock, QrCode, RefreshCw, Ticket, Zap } from './Icons';
import CountdownTimer from './CountdownTimer';

export default function MyBookingsPage({
  activeHolds,
  pastHolds,
  confirmedBookings,
  cancelledBookings,
  onOpenHoldModal,
  onCancelHold,
  onExtendHold,
  onCancelBooking,
  onOpenTicket,
  onOpenTesterDrawer,
  onRefresh,
  busyId,
}) {
  const [historyOpen, setHistoryOpen] = useState(false);

  return (
    <div className="sl-container">
      {/* Top Header + Tester Drawer Launcher */}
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
            Manage 120s holds, view boarding-pass QR tickets, or cancel confirmed seats atomically (G4).
          </p>
        </div>
        {onOpenTesterDrawer && (
          <button type="button" className="btn btn-aurora btn-sm" onClick={onOpenTesterDrawer}>
            <Zap size={14} /> Open Live G1–G5 Concurrency Tester
          </button>
        )}
      </div>

      {/* Summary Counters (Active Holds, Confirmed Bookings, Cancelled) */}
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
          <span className="badge-pill badge-amber mono">G2 • 120s TTL</span>
        </div>

        {activeHolds.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            No active holds running. Pick an event in Explore to lock seats for 120 seconds.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {activeHolds.map((hold) => (
              <div
                key={hold.id}
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: 'rgba(9, 13, 22, 0.72)',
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
                    Hold ID: <span className="mono">{String(hold.id).slice(0, 12)}</span> • {hold.seats_count} seat(s) •
                    Time Left:{' '}
                    <span className="mono" style={{ color: 'var(--amber)', fontWeight: 800 }}>
                      <CountdownTimer expiresAt={hold.expires_at} onExpire={onRefresh} />
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-glass btn-sm"
                    disabled={busyId === hold.id}
                    onClick={() => onExtendHold(hold)}
                  >
                    <RefreshCw size={13} /> +60s
                  </button>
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
                    disabled={busyId === hold.id}
                    onClick={() => onOpenHoldModal(hold)}
                  >
                    Confirm
                  </button>
                </div>
              </div>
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
              return (
                <div
                  key={b.id}
                  style={{
                    padding: 15,
                    borderRadius: 14,
                    background: 'rgba(9, 13, 22, 0.72)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1rem' }}>{b.event_name}</strong>
                      <span className="badge-pill badge-emerald" style={{ fontSize: '0.68rem' }}>
                        CONFIRMED
                      </span>
                    </div>
                    <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--cyan-bright)' }}>
                      Booking ID: {b.id} • Hold ID: {b.hold_id || '—'}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Seats: {b.seats_count} seat(s) • {b.venue || 'Main Auditorium'} •{' '}
                      {totalPaid > 0 ? `₹${totalPaid.toLocaleString('en-IN')}` : 'Free Pass'}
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
                      className="btn btn-danger-glass btn-sm"
                      disabled={busyId === b.id}
                      onClick={() => onCancelBooking(b.id)}
                    >
                      {busyId === b.id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible Expired Hold & Cancelled History */}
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
                      background: 'rgba(9,13,22,0.72)',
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
                      background: 'rgba(9,13,22,0.72)',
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
