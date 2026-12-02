import { useState } from 'react';
import CountdownTimer, { getRemainingMs } from './CountdownTimer';
import TicketModal from './TicketModal';

export default function MyBookingsPage({
  holds,
  bookings,
  loading,
  user,
  getIdempotencyKey,
  onConfirmHold,
  onCancelHold,
  onExtendHold,
  onCancelBooking,
  onRefresh,
  notify,
}) {
  const [busyId, setBusyId] = useState(null);
  const [ticketBooking, setTicketBooking] = useState(null);

  const activeHolds = holds.filter(
    (h) => h.status === 'ACTIVE' && getRemainingMs(h.expires_at) > 0
  );
  const pastHolds = holds.filter(
    (h) => h.status !== 'ACTIVE' || getRemainingMs(h.expires_at) <= 0
  );
  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const cancelledBookings = bookings.filter((b) => b.status === 'CANCELLED');

  const handleConfirm = async (hold) => {
    setBusyId(`confirm-${hold.id}`);
    try {
      const key = getIdempotencyKey(hold.id);
      await onConfirmHold(hold, key);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelHold = async (holdId) => {
    setBusyId(`cancel-hold-${holdId}`);
    try {
      await onCancelHold(holdId);
    } finally {
      setBusyId(null);
    }
  };

  const handleExtendHold = async (holdId) => {
    setBusyId(`extend-hold-${holdId}`);
    try {
      await onExtendHold(holdId);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    setBusyId(`cancel-booking-${bookingId}`);
    try {
      await onCancelBooking(bookingId);
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyBookingId = async (id) => {
    try {
      await navigator.clipboard.writeText(id);
      notify('success', 'Booking ID copied to clipboard.');
    } catch {
      notify('info', `Booking ID: ${id}`);
    }
  };

  const handleExportCsv = () => {
    const header = ['Type', 'ID', 'Event', 'Seats', 'Status', 'IdempotencyKey', 'CreatedAt'];
    const rows = [
      ...holds.map((h) => [
        'HOLD',
        h.id,
        `"${String(h.event_name || '').replace(/"/g, '""')}"`,
        h.seats_count,
        h.status,
        '',
        h.created_at,
      ]),
      ...bookings.map((b) => [
        'BOOKING',
        b.id,
        `"${String(b.event_name || '').replace(/"/g, '""')}"`,
        b.seats_count,
        b.status,
        b.idempotency_key,
        b.created_at,
      ]),
    ];

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `seatlock-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify('success', 'Exported holds & bookings to CSV.');
  };

  return (
    <div className="stack">
      <div className="bento-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <span className="tag-pill tag-cobalt">Passbook &amp; Hold Queue</span>
          <h2 style={{ margin: '0.35rem 0 0.15rem' }}>Your Reservations</h2>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Confirm active 120s holds idempotently or manage confirmed QR passes.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-outline"
            disabled={holds.length === 0 && bookings.length === 0}
            onClick={handleExportCsv}
          >
            Export CSV
          </button>
          <button type="button" className="btn btn-cobalt" onClick={onRefresh}>
            Refresh
          </button>
        </div>
      </div>

      <div className="passbook-cols">
        {/* Left Column: Active Holds */}
        <div className="bento-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
            <h3 style={{ margin: 0 }}>Active Holds ({activeHolds.length})</h3>
            <span className="tag-pill tag-amber">120s TTL</span>
          </div>

          {loading && holds.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading holds...</div>
          ) : activeHolds.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              No active holds. Select any event in Live Marketplace or Ticket Studio to lock seats.
            </div>
          ) : (
            <div className="stack">
              {activeHolds.map((hold) => (
                <div key={hold.id} className="list-item">
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <strong>{hold.event_name}</strong>
                      <span className="tag-pill tag-cobalt">{hold.seats_count} seat(s)</span>
                      <span className="tag-pill tag-amber">
                        <CountdownTimer expiresAt={hold.expires_at} onExpire={onRefresh} />
                      </span>
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                      Hold ID: <code>{hold.id.slice(0, 14)}...</code>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {(hold.extended_count || 0) === 0 && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ padding: '0.38rem 0.7rem', fontSize: '0.78rem' }}
                        disabled={busyId !== null}
                        onClick={() => handleExtendHold(hold.id)}
                      >
                        {busyId === `extend-hold-${hold.id}` ? '...' : '+1m'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-danger-soft"
                      style={{ padding: '0.38rem 0.7rem', fontSize: '0.78rem' }}
                      disabled={busyId !== null}
                      onClick={() => handleCancelHold(hold.id)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-emerald"
                      style={{ padding: '0.38rem 0.8rem', fontSize: '0.78rem' }}
                      disabled={busyId !== null}
                      onClick={() => handleConfirm(hold)}
                    >
                      {busyId === `confirm-${hold.id}` ? 'Confirming...' : 'Confirm'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Confirmed Bookings & History */}
        <div className="stack">
          <div className="bento-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
              <h3 style={{ margin: 0 }}>Confirmed Passes ({confirmedBookings.length})</h3>
              <span className="tag-pill tag-emerald">Confirmed</span>
            </div>

            {loading && bookings.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading bookings...</div>
            ) : confirmedBookings.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No confirmed passes yet.
              </div>
            ) : (
              <div className="stack">
                {confirmedBookings.map((booking) => (
                  <div key={booking.id} className="list-item">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <strong>{booking.event_name}</strong>
                        <span className="tag-pill tag-cobalt">{booking.seats_count} seat(s)</span>
                        <span className="tag-pill tag-emerald">CONFIRMED</span>
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.28rem' }}>
                        {booking.event_venue && <span>{booking.event_venue} &bull; </span>}
                        ID: <code>{booking.id.slice(0, 12)}...</code>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.45rem' }}>
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
                        onClick={() => setTicketBooking(booking)}
                      >
                        QR Pass
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-solid"
                        style={{ padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
                        disabled={busyId !== null}
                        onClick={() => handleCancelBooking(booking.id)}
                      >
                        {busyId === `cancel-booking-${booking.id}` ? '...' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {(pastHolds.length > 0 || cancelledBookings.length > 0) && (
            <div className="bento-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>
                  History ({pastHolds.length + cancelledBookings.length})
                </h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Expired &amp; Cancelled
                </span>
              </div>
              <div className="stack" style={{ gap: '0.55rem' }}>
                {pastHolds.slice(0, 8).map((h) => {
                  const st =
                    h.status === 'ACTIVE' && getRemainingMs(h.expires_at) <= 0 ? 'EXPIRED' : h.status;
                  return (
                    <div key={`ph-${h.id}`} className="list-item" style={{ padding: '0.65rem 0.85rem' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{h.event_name}</span>
                      <span className="tag-pill" style={{ background: 'var(--border)', color: 'var(--text-muted)' }}>
                        HOLD {st}
                      </span>
                    </div>
                  );
                })}
                {cancelledBookings.slice(0, 8).map((b) => (
                  <div key={`cb-${b.id}`} className="list-item" style={{ padding: '0.65rem 0.85rem' }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{b.event_name}</span>
                    <span className="tag-pill tag-danger">CANCELLED</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {ticketBooking && (
        <TicketModal
          booking={ticketBooking}
          user={user}
          onClose={() => setTicketBooking(null)}
          onCopyId={handleCopyBookingId}
        />
      )}
    </div>
  );
}
