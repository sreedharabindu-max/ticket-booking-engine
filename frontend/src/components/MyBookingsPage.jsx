import React from 'react';
import { Clock, Download, QrCode, RefreshCw, Ticket, XCircle } from './Icons';
import CountdownTimer from './CountdownTimer';

export default function MyBookingsPage({
  activeHolds,
  pastHolds,
  confirmedBookings,
  cancelledBookings,
  onConfirmHold,
  onCancelHold,
  onExtendHold,
  onCancelBooking,
  onOpenTicket,
  busyId,
}) {
  function exportCsv() {
    const rows = [
      ['Booking ID', 'Event', 'Venue', 'Seats', 'Unit Price', 'Total', 'Status', 'Created At'],
      ...confirmedBookings.map((b) => [
        b.id,
        `"${(b.event_name || '').replace(/"/g, '""')}"`,
        `"${(b.venue || '').replace(/"/g, '""')}"`,
        b.seats_count,
        b.ticket_price || 0,
        (b.seats_count || 1) * (b.ticket_price || 0),
        b.status,
        b.created_at,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'seatlock-bookings.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Active 120s Holds */}
      <div className="dark-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Clock size={18} color="var(--amber)" />
            <h3 style={{ margin: 0, fontSize: '1.12rem' }}>Active Seat Holds ({activeHolds.length})</h3>
          </div>
          <span className="badge-pill badge-amber">120s TTL Lock</span>
        </div>

        {activeHolds.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            No pending checkout holds. Select seats in Discover or the 3D Seat Explorer to lock for 120 seconds.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {activeHolds.map((h) => (
              <div
                key={h.id}
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{h.event_name}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {h.seats_count} seat(s) • {h.ticket_price > 0 ? `₹${h.ticket_price * h.seats_count}` : 'Free'} • Expires in{' '}
                    <span className="mono" style={{ color: 'var(--amber)', fontWeight: 700 }}>
                      <CountdownTimer expiresAt={h.expires_at} />
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-dark btn-sm"
                    disabled={busyId === h.id}
                    onClick={() => onExtendHold(h)}
                  >
                    <RefreshCw size={13} /> +1m
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={busyId === h.id}
                    onClick={() => onCancelHold(h)}
                  >
                    Release
                  </button>
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    disabled={busyId === h.id}
                    onClick={() => onConfirmHold(h)}
                  >
                    Confirm & Pay
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmed QR Passes */}
      <div className="dark-panel">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Ticket size={18} color="var(--emerald-bright)" />
            <h3 style={{ margin: 0, fontSize: '1.12rem' }}>Confirmed QR Passes ({confirmedBookings.length})</h3>
          </div>
          {confirmedBookings.length > 0 && (
            <button type="button" className="btn btn-dark btn-sm" onClick={exportCsv}>
              <Download size={14} /> Export CSV
            </button>
          )}
        </div>

        {confirmedBookings.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            No confirmed tickets yet. Confirm an active hold to generate an entry QR pass.
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 }}>
            {confirmedBookings.map((b) => {
              const totalPaid = Number(b.ticket_price || 0) * Number(b.seats_count || 1);
              return (
                <div
                  key={b.id}
                  style={{
                    padding: 16,
                    borderRadius: 16,
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="badge-pill badge-published">Confirmed</span>
                    <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--amber)', fontWeight: 700 }}>
                      {totalPaid > 0 ? `₹${totalPaid.toLocaleString('en-IN')}` : 'Free Pass'}
                    </span>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{b.event_name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {b.venue || 'Main Auditorium'} • {b.seats_count} seat(s)
                    </div>
                  </div>
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    ID: {b.id}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                    <button
                      type="button"
                      className="btn btn-emerald btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onOpenTicket(b)}
                    >
                      <QrCode size={14} /> Open QR Pass
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busyId === b.id}
                      onClick={() => onCancelBooking(b.id)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* History */}
      {(pastHolds.length > 0 || cancelledBookings.length > 0) && (
        <div className="dark-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <XCircle size={16} color="var(--text-muted)" />
            <h3 style={{ margin: 0, fontSize: '1rem' }}>
              Released Holds & Cancelled Passes ({pastHolds.length + cancelledBookings.length})
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {cancelledBookings.map((c) => (
              <div
                key={c.id}
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'var(--bg-input)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.82rem',
                  color: 'var(--text-muted)',
                }}
              >
                <span>
                  {c.event_name} ({c.seats_count} seat{c.seats_count > 1 ? 's' : ''})
                </span>
                <span className="badge-pill badge-danger" style={{ fontSize: '0.68rem' }}>
                  Refunded / Cancelled
                </span>
              </div>
            ))}
            {pastHolds.slice(0, 6).map((h) => (
              <div
                key={h.id}
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'var(--bg-input)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.82rem',
                  color: 'var(--text-muted)',
                }}
              >
                <span>
                  {h.event_name} ({h.seats_count} seat{h.seats_count > 1 ? 's' : ''})
                </span>
                <span className="mono">{h.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
