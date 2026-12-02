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
      <section className="hero-banner compact">
        <div className="hero-pill">SEATLOCK &bull; BOOKING PASSBOOK</div>
        <div className="hero-top-row">
          <div>
            <h1>My Bookings &amp; Seat Holds</h1>
            <p>
              Confirm active holds before the TTL expires using your Idempotency-Key.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={holds.length === 0 && bookings.length === 0}
              onClick={handleExportCsv}
            >
              Export CSV
            </button>
            <button type="button" className="btn btn-secondary" onClick={onRefresh}>
              Refresh Bookings
            </button>
          </div>
        </div>
      </section>

      <div className="kpi-strip three">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Active Holds</div>
            <div className="kpi-value">{activeHolds.length}</div>
            <div className="kpi-sub">Awaiting confirmation</div>
          </div>
          <div className="kpi-icon-box" style={{ background: '#fef3c7', color: '#d97706' }}>
            &#9201;
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Confirmed Bookings</div>
            <div className="kpi-value">{confirmedBookings.length}</div>
            <div className="kpi-sub">Guaranteed seats</div>
          </div>
          <div className="kpi-icon-box" style={{ background: '#d1fae5', color: '#059669' }}>
            &#128737;
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Cancelled Bookings</div>
            <div className="kpi-value">{cancelledBookings.length}</div>
            <div className="kpi-sub">Returned to inventory</div>
          </div>
          <div className="kpi-icon-box" style={{ background: '#ffe4e6', color: '#e11d48' }}>
            &#127915;
          </div>
        </div>
      </div>

      <section className="passbook-section">
        <div className="passbook-section-head">
          <h3>Active Holds ({activeHolds.length})</h3>
          <span className="badge badge-active">Temporary Hold</span>
        </div>

        {loading && holds.length === 0 ? (
          <div className="empty-state">Loading holds...</div>
        ) : activeHolds.length === 0 ? (
          <div className="empty-state" style={{ textAlign: 'left', padding: '0.5rem 0' }}>
            No active holds. Visit Explore Events to place a seat hold.
          </div>
        ) : (
          <div className="item-list">
            {activeHolds.map((hold) => (
              <div key={hold.id} className="list-row">
                <div className="list-row-info">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <h4 style={{ margin: 0 }}>{hold.event_name}</h4>
                    <span className="badge badge-available">{hold.seats_count} seat(s)</span>
                    <span className="badge badge-active">ACTIVE</span>
                  </div>
                  <div className="list-row-meta" style={{ marginTop: '0.35rem' }}>
                    {hold.event_venue && <span>&#128205; {hold.event_venue}</span>}
                    <span>Hold ID: <code>{hold.id}</code></span>
                  </div>
                </div>

                <div className="list-row-actions">
                  <span className="timer-pill">
                    <CountdownTimer expiresAt={hold.expires_at} onExpire={onRefresh} />
                  </span>
                  {(hold.extended_count || 0) === 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary"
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
      </section>

      <section className="passbook-section">
        <div className="passbook-section-head">
          <h3>Confirmed Bookings ({confirmedBookings.length})</h3>
          <span className="badge badge-confirmed">CONFIRMED</span>
        </div>

        {loading && bookings.length === 0 ? (
          <div className="empty-state">Loading bookings...</div>
        ) : confirmedBookings.length === 0 ? (
          <div className="empty-state" style={{ textAlign: 'left', padding: '0.5rem 0' }}>
            You have no confirmed bookings yet.
          </div>
        ) : (
          <div className="item-list">
            {confirmedBookings.map((booking) => (
              <div key={booking.id} className="list-row">
                <div className="list-row-info">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <h4 style={{ margin: 0 }}>{booking.event_name}</h4>
                    <span className="badge badge-available">{booking.seats_count} seat(s)</span>
                    <span className="badge badge-confirmed">CONFIRMED</span>
                  </div>
                  <div className="list-row-meta" style={{ marginTop: '0.35rem' }}>
                    {booking.event_date && (
                      <span>
                        &#128197;{' '}
                        {new Date(booking.event_date).toLocaleString([], {
                          month: 'numeric',
                          day: 'numeric',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                    {booking.event_venue && <span>&#128205; {booking.event_venue}</span>}
                  </div>
                  <div className="list-row-meta" style={{ marginTop: '0.25rem', fontSize: '0.74rem' }}>
                    <span>Booking ID: <code>{booking.id}</code></span>
                    <span>&bull; Hold ID: <code>{booking.hold_id}</code></span>
                    <span>&bull; Booked {new Date(booking.created_at).toLocaleString()}</span>
                  </div>
                </div>

                <div className="list-row-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setTicketBooking(booking)}
                  >
                    View Pass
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
      </section>

      {(pastHolds.length > 0 || cancelledBookings.length > 0) && (
        <section className="passbook-section">
          <div className="passbook-section-head">
            <h3>History ({pastHolds.length + cancelledBookings.length})</h3>
            <span className="badge badge-expired">Past Holds &amp; Cancellations</span>
          </div>
          <div className="item-list">
            {pastHolds.map((hold) => {
              const displayStatus =
                hold.status === 'ACTIVE' && getRemainingMs(hold.expires_at) <= 0
                  ? 'EXPIRED'
                  : hold.status;
              return (
                <div key={`past-hold-${hold.id}`} className="list-row">
                  <div className="list-row-info">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <h4 style={{ margin: 0 }}>{hold.event_name}</h4>
                      <span className="badge badge-available">{hold.seats_count} seat(s)</span>
                      <span className={`badge badge-${displayStatus.toLowerCase()}`}>
                        HOLD {displayStatus}
                      </span>
                    </div>
                    <div className="list-row-meta" style={{ marginTop: '0.25rem' }}>
                      <span>Created {new Date(hold.created_at).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              );
            })}
            {cancelledBookings.map((booking) => (
              <div key={`cancelled-${booking.id}`} className="list-row">
                <div className="list-row-info">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <h4 style={{ margin: 0 }}>{booking.event_name}</h4>
                    <span className="badge badge-available">{booking.seats_count} seat(s)</span>
                    <span className="badge badge-cancelled">BOOKING CANCELLED</span>
                  </div>
                  <div className="list-row-meta" style={{ marginTop: '0.25rem' }}>
                    <span>Booking ID: <code>{booking.id}</code></span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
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
