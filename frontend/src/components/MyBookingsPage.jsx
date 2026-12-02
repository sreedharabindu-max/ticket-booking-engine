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
  onCancelBooking,
  onRefresh,
  notify,
}) {
  const [busyId, setBusyId] = useState(null);
  const [ticketBooking, setTicketBooking] = useState(null);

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
      <div className="section-header">
        <h2>My Holds &amp; Bookings</h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={holds.length === 0 && bookings.length === 0}
            onClick={handleExportCsv}
          >
            Export CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={onRefresh}>
            Refresh
          </button>
        </div>
      </div>

      <section>
        <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
          Seat Holds ({holds.length})
        </h3>
        {loading && holds.length === 0 ? (
          <div className="empty-state">Loading holds...</div>
        ) : holds.length === 0 ? (
          <div className="empty-state">You have no seat holds yet.</div>
        ) : (
          <div className="item-list">
            {holds.map((hold) => {
              const isActive =
                hold.status === 'ACTIVE' && getRemainingMs(hold.expires_at) > 0;
              const displayStatus =
                hold.status === 'ACTIVE' && !isActive ? 'EXPIRED' : hold.status;

              return (
                <div
                  key={hold.id}
                  className="list-row"
                  style={{
                    borderLeftColor:
                      displayStatus === 'ACTIVE'
                        ? '#f59e0b'
                        : displayStatus === 'CONFIRMED'
                          ? '#10b981'
                          : '#94a3b8',
                  }}
                >
                  <div className="list-row-info">
                    <h4>{hold.event_name}</h4>
                    <div className="list-row-meta">
                      <span>
                        <strong>{hold.seats_count}</strong>{' '}
                        {hold.seats_count === 1 ? 'seat' : 'seats'}
                      </span>
                      <span className={`badge badge-${displayStatus.toLowerCase()}`}>
                        {displayStatus}
                      </span>
                      <span>
                        Created {new Date(hold.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>

                  <div className="list-row-actions">
                    {isActive && (
                      <>
                        <span className="timer-pill">
                          <CountdownTimer
                            expiresAt={hold.expires_at}
                            onExpire={onRefresh}
                          />
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger-outline"
                          disabled={busyId !== null}
                          onClick={() => handleCancelHold(hold.id)}
                        >
                          {busyId === `cancel-hold-${hold.id}`
                            ? 'Cancelling...'
                            : 'Cancel Hold'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-success"
                          disabled={busyId !== null}
                          onClick={() => handleConfirm(hold)}
                        >
                          {busyId === `confirm-${hold.id}`
                            ? 'Confirming...'
                            : 'Confirm Booking'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>
          Bookings ({bookings.length})
        </h3>
        {loading && bookings.length === 0 ? (
          <div className="empty-state">Loading bookings...</div>
        ) : bookings.length === 0 ? (
          <div className="empty-state">You have no bookings yet.</div>
        ) : (
          <div className="item-list">
            {bookings.map((booking) => (
              <div
                key={booking.id}
                className="list-row"
                style={{
                  borderLeftColor:
                    booking.status === 'CONFIRMED' ? '#10b981' : '#94a3b8',
                }}
              >
                <div className="list-row-info">
                  <h4>{booking.event_name}</h4>
                  <div className="list-row-meta">
                    <span>
                      <strong>{booking.seats_count}</strong>{' '}
                      {booking.seats_count === 1 ? 'seat' : 'seats'}
                    </span>
                    <span className={`badge badge-${booking.status.toLowerCase()}`}>
                      {booking.status}
                    </span>
                    <span>
                      Key: <code>{booking.idempotency_key.slice(0, 8)}...</code>
                    </span>
                    <span>
                      Booked {new Date(booking.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                </div>

                <div className="list-row-actions">
                  {booking.status === 'CONFIRMED' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setTicketBooking(booking)}
                      >
                        View Pass
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline"
                        disabled={busyId !== null}
                        onClick={() => handleCancelBooking(booking.id)}
                      >
                        {busyId === `cancel-booking-${booking.id}`
                          ? 'Cancelling...'
                          : 'Cancel Booking'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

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
