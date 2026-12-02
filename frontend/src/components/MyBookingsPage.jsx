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
    notify('success', 'Exported your holds & bookings to CSV.');
  };

  return (
    <div className="stack">
      <div className="hub-banner-strip">
        <div>
          <span className="badge badge-pink">BOOKING PASSBOOK</span>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
            Confirm active holds before the 120s TTL expires using your Idempotency-Key.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-dark"
            disabled={holds.length === 0 && bookings.length === 0}
            onClick={handleExportCsv}
          >
            Export CSV
          </button>
          <button type="button" className="btn btn-pink" onClick={onRefresh}>
            Refresh Bookings
          </button>
        </div>
      </div>

      <div className="dark-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
          <h3 className="serif" style={{ margin: 0 }}>Active Holds ({activeHolds.length})</h3>
          <span className="badge badge-active">Temporary Hold</span>
        </div>

        {loading && holds.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading holds...</div>
        ) : activeHolds.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            No active holds. Visit Explore Events or 3D Seat Explorer to place a seat hold.
          </div>
        ) : (
          <div className="stack">
            {activeHolds.map((hold) => (
              <div key={hold.id} className="list-row">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong>{hold.event_name}</strong>
                    <span className="badge badge-pink">{hold.seats_count} seat(s)</span>
                    <span className="badge badge-active">ACTIVE</span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                    {hold.event_venue && <span>{hold.event_venue} &bull; </span>}
                    Hold ID: <code>{hold.id}</code>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span className="badge badge-active" style={{ fontSize: '0.82rem' }}>
                    <CountdownTimer expiresAt={hold.expires_at} onExpire={onRefresh} />
                  </span>
                  {(hold.extended_count || 0) === 0 && (
                    <button
                      type="button"
                      className="btn btn-dark"
                      disabled={busyId !== null}
                      onClick={() => handleExtendHold(hold.id)}
                    >
                      {busyId === `extend-hold-${hold.id}` ? 'Extending...' : '+1m Extend'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger-outline"
                    disabled={busyId !== null}
                    onClick={() => handleCancelHold(hold.id)}
                  >
                    {busyId === `cancel-hold-${hold.id}` ? 'Cancelling...' : 'Cancel Hold'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-success"
                    disabled={busyId !== null}
                    onClick={() => handleConfirm(hold)}
                  >
                    {busyId === `confirm-${hold.id}` ? 'Confirming...' : 'Confirm Booking'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="dark-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
          <h3 className="serif" style={{ margin: 0 }}>
            Confirmed Bookings ({confirmedBookings.length})
          </h3>
          <span className="badge badge-confirmed">CONFIRMED</span>
        </div>

        {loading && bookings.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading bookings...</div>
        ) : confirmedBookings.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            You have no confirmed bookings yet.
          </div>
        ) : (
          <div className="stack">
            {confirmedBookings.map((booking) => (
              <div key={booking.id} className="list-row">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong>{booking.event_name}</strong>
                    <span className="badge badge-pink">{booking.seats_count} seat(s)</span>
                    <span className="badge badge-confirmed">CONFIRMED</span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                    {booking.event_date && (
                      <span>{new Date(booking.event_date).toLocaleString()} &bull; </span>
                    )}
                    {booking.event_venue && <span>{booking.event_venue}</span>}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    Booking ID: <code>{booking.id}</code> &bull; Hold ID: <code>{booking.hold_id}</code>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-dark"
                    onClick={() => setTicketBooking(booking)}
                  >
                    View QR Pass
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-solid"
                    disabled={busyId !== null}
                    onClick={() => handleCancelBooking(booking.id)}
                  >
                    {busyId === `cancel-booking-${booking.id}` ? 'Cancelling...' : 'Cancel Booking'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {(pastHolds.length > 0 || cancelledBookings.length > 0) && (
        <div className="dark-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <h3 className="serif" style={{ margin: 0 }}>
              History ({pastHolds.length + cancelledBookings.length})
            </h3>
            <span className="badge badge-expired">Past Holds &amp; Cancellations</span>
          </div>
          <div className="stack">
            {pastHolds.map((hold) => {
              const displayStatus =
                hold.status === 'ACTIVE' && getRemainingMs(hold.expires_at) <= 0
                  ? 'EXPIRED'
                  : hold.status;
              return (
                <div key={`past-hold-${hold.id}`} className="list-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <strong>{hold.event_name}</strong>
                    <span className="badge badge-pink">{hold.seats_count} seat(s)</span>
                    <span className="badge badge-expired">HOLD {displayStatus}</span>
                  </div>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {new Date(hold.created_at).toLocaleString()}
                  </span>
                </div>
              );
            })}
            {cancelledBookings.map((booking) => (
              <div key={`cancelled-${booking.id}`} className="list-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <strong>{booking.event_name}</strong>
                  <span className="badge badge-pink">{booking.seats_count} seat(s)</span>
                  <span className="badge badge-cancelled">BOOKING CANCELLED</span>
                </div>
                <code style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{booking.id}</code>
              </div>
            ))}
          </div>
        </div>
      )}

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
