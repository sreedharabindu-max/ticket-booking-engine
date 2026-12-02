import { useMemo, useState } from 'react';
import AuditoriumHall from './AuditoriumHall';
import MyBookingsPage from './MyBookingsPage';
import ConcurrencyLab from './ConcurrencyLab';
import CreateEventPage from './CreateEventPage';
import { getRemainingMs } from './CountdownTimer';

export default function AttendeeHub({
  hubTab,
  setHubTab,
  user,
  token,
  events = [],
  holds = [],
  bookings = [],
  waitlist = [],
  savedEventIds = [],
  profile,
  onSaveProfile,
  theme,
  onToggleTheme,
  sseConnected,
  loadingMy,
  getIdempotencyKey,
  onConfirmHold,
  onCancelHold,
  onExtendHold,
  onCancelBooking,
  onHoldSeats,
  onToggleSave,
  onOpenDetails,
  onBrowseEvents,
  onRefresh,
  onLogout,
  notify,
}) {
  const [selectedHallEventId, setSelectedHallEventId] = useState(null);
  const [draftName, setDraftName] = useState(profile.displayName || user?.name || '');
  const [draftPhone, setDraftPhone] = useState(profile.phone || '+91 98765 43210');
  const [draftCity, setDraftCity] = useState(profile.preferredCity || 'All Cities');
  const [draftAvatar, setDraftAvatar] = useState(profile.avatarUrl || '');
  const [alertBooking, setAlertBooking] = useState(profile.alertBooking ?? true);
  const [alertExpiry, setAlertExpiry] = useState(profile.alertExpiry ?? true);

  const activeHolds = useMemo(
    () => holds.filter((h) => h.status === 'ACTIVE' && getRemainingMs(h.expires_at) > 0),
    [holds]
  );
  const confirmedBookings = useMemo(
    () => bookings.filter((b) => b.status === 'CONFIRMED'),
    [bookings]
  );
  const totalOwnedSeats = useMemo(
    () => confirmedBookings.reduce((sum, b) => sum + (b.seats_count || 0), 0),
    [confirmedBookings]
  );

  const savedSet = useMemo(() => new Set(savedEventIds), [savedEventIds]);
  const savedEventsList = useMemo(
    () => events.filter((e) => savedSet.has(e.id)),
    [events, savedSet]
  );

  const activeHallEvent = useMemo(() => {
    if (events.length === 0) return null;
    return events.find((e) => e.id === selectedHallEventId) || events[0];
  }, [events, selectedHallEventId]);

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    onSaveProfile({
      displayName: draftName.trim() || user?.name || 'User',
      phone: draftPhone.trim(),
      preferredCity: draftCity.trim() || 'All Cities',
      avatarUrl: draftAvatar.trim(),
      alertBooking,
      alertExpiry,
    });
    notify('success', 'Profile & personal settings saved!');
  };

  const navItems = [
    { key: 'overview', label: 'Overview' },
    { key: 'explorer', label: '3D Seat Explorer' },
    { key: 'holds', label: 'Active Holds', badge: activeHolds.length },
    { key: 'bookings', label: 'My Bookings', badge: confirmedBookings.length },
    { key: 'lab', label: 'Concurrency Lab' },
    { key: 'saved', label: 'Saved Events', badge: savedEventsList.length },
    { key: 'host', label: '+ Host an Event' },
    { key: 'settings', label: 'Profile & Settings' },
  ];

  const displayName = profile.displayName || user?.name || user?.email || 'Guest';

  return (
    <div className="hub-layout">
      <aside className="hub-sidebar">
        <button
          type="button"
          className="brand-mark"
          onClick={onBrowseEvents}
          style={{ padding: '0.2rem 0.4rem' }}
        >
          <span style={{ color: 'var(--pink)', fontSize: '1.15rem' }}>&#127903;</span>
          <span className="brand-wordmark">SEATLOCK</span>
        </button>

        <span className="hub-pill">ATTENDEE HUB</span>

        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`hub-nav-item ${hubTab === item.key ? 'active' : ''}`}
            onClick={() => setHubTab(item.key)}
          >
            <span>{item.label}</span>
            {item.badge > 0 && (
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  padding: '0.1rem 0.45rem',
                  borderRadius: '999px',
                  background: hubTab === item.key ? 'rgba(255,255,255,0.22)' : 'var(--bg-input)',
                }}
              >
                {item.badge}
              </span>
            )}
          </button>
        ))}

        <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
          <button
            type="button"
            className="hub-nav-item"
            style={{ width: '100%' }}
            onClick={onLogout}
          >
            <span>&rarr; Logout</span>
          </button>
        </div>
      </aside>

      <main className="hub-main">
        <div className="hub-topbar">
          <div>
            <h1 className="serif" style={{ margin: '0 0 0.25rem', fontSize: '1.85rem' }}>
              {hubTab === 'settings'
                ? 'Profile & Personal Settings'
                : hubTab === 'explorer'
                  ? '3D Auditorium Hall & Seat Explorer'
                  : hubTab === 'saved'
                    ? 'Saved Events'
                    : `Welcome back, ${displayName}`}
            </h1>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {hubTab === 'settings'
                ? 'Manage your identity, city preferences, and notification alerts.'
                : 'Live overview of your 3D seat holds, QR confirmations, saved favorites, and telemetry.'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="icon-circle-btn"
              onClick={onToggleTheme}
              title="Toggle Dark / Light Theme"
            >
              {theme === 'dark' ? '\u2600' : '\u263E'}
            </button>
            <button type="button" className="btn btn-dark" onClick={onBrowseEvents}>
              Browse Events
            </button>
            <div style={{ textAlign: 'right', fontSize: '0.78rem' }}>
              <div style={{ fontWeight: 700 }}>{displayName}</div>
              <div style={{ color: 'var(--text-muted)' }}>{user?.email}</div>
            </div>
          </div>
        </div>

        {hubTab === 'overview' && (
          <>
            <div className="hub-banner-strip">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                <span className="badge badge-pink">
                  Preferred City: {profile.preferredCity || 'All Cities'}
                </span>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {events.length} live event(s) available for instant 3D Hall inspection
                </span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-pink"
                  style={{ padding: '0.38rem 0.85rem', fontSize: '0.78rem' }}
                  onClick={() => setHubTab('explorer')}
                >
                  Explore 3D Halls
                </button>
                <button
                  type="button"
                  className="btn btn-dark"
                  style={{ padding: '0.38rem 0.85rem', fontSize: '0.78rem' }}
                  onClick={() => setHubTab('holds')}
                >
                  Active Holds ({activeHolds.length})
                </button>
                <button
                  type="button"
                  className="btn btn-dark"
                  style={{ padding: '0.38rem 0.85rem', fontSize: '0.78rem' }}
                  onClick={() => setHubTab('bookings')}
                >
                  My QR Passes ({confirmedBookings.length})
                </button>
              </div>
            </div>

            <div className="kpi-grid-4">
              <div className="kpi-dark-card">
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Active 120s Holds
                </div>
                <div className="kpi-dark-num" style={{ color: 'var(--pink)' }}>
                  {activeHolds.length}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {activeHolds.length === 0 ? 'No pending checkout locks' : 'Ready to confirm'}
                </div>
              </div>
              <div className="kpi-dark-card">
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Confirmed Tickets
                </div>
                <div className="kpi-dark-num" style={{ color: 'var(--green)' }}>
                  {confirmedBookings.length}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {totalOwnedSeats} guaranteed seat(s)
                </div>
              </div>
              <div className="kpi-dark-card">
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Waitlist Queue
                </div>
                <div className="kpi-dark-num">{waitlist.length}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  Auto-alerted on seat release
                </div>
              </div>
              <div className="kpi-dark-card">
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Saved Favorites
                </div>
                <div className="kpi-dark-num" style={{ color: 'var(--pink)' }}>
                  {savedEventsList.length}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  Synced across browser sessions
                </div>
              </div>
            </div>

            <div className="overview-split">
              <div className="dark-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div>
                  <div
                    style={{
                      fontSize: '0.68rem',
                      letterSpacing: '0.12em',
                      color: 'var(--pink)',
                      fontWeight: 700,
                      marginBottom: '0.35rem',
                    }}
                  >
                    INTERACTIVE HALL EXPLORER
                  </div>
                  <h2 className="serif" style={{ margin: '0 0 0.45rem', fontSize: '1.4rem' }}>
                    3D Auditorium Hall &amp; Seat POV
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    Preview your view from any seat, inspect the full 3D Hall, or switch to
                    2D Seat Map to lock seats atomically for 120s.
                  </p>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  {events.slice(0, 6).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      className={`city-chip ${activeHallEvent?.id === ev.id ? 'active' : ''}`}
                      onClick={() => setSelectedHallEventId(ev.id)}
                    >
                      {ev.name.slice(0, 26)}
                    </button>
                  ))}
                </div>

                {activeHallEvent && (
                  <div
                    style={{
                      marginTop: 'auto',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: '0.65rem',
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border)',
                      borderRadius: '12px',
                      padding: '0.85rem',
                      textAlign: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Open</div>
                      <div style={{ fontWeight: 800, color: 'var(--green)', fontSize: '1.05rem' }}>
                        {activeHallEvent.available_seats}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Locked</div>
                      <div style={{ fontWeight: 800, color: 'var(--amber)', fontSize: '1.05rem' }}>
                        {activeHallEvent.active_holds}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Booked</div>
                      <div style={{ fontWeight: 800, color: 'var(--pink)', fontSize: '1.05rem' }}>
                        {activeHallEvent.confirmed_bookings}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <AuditoriumHall
                event={activeHallEvent}
                onHoldSeats={onHoldSeats}
                compact
              />
            </div>

            <div className="telemetry-grid">
              <div className="dark-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <div>
                    <span className="badge badge-published">LIVE 3D PASS TELEMETRY</span>
                    <h3 className="serif" style={{ margin: '0.45rem 0 0.15rem', fontSize: '1.25rem' }}>
                      SeatLock Inventory Stream
                    </h3>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {confirmedBookings.length} active QR pass(es) &amp; {activeHolds.length} pending hold(s)
                    </div>
                  </div>
                  <span className="badge badge-pink">
                    {sseConnected ? 'SSE Connected' : '5s Polling'}
                  </span>
                </div>

                <div
                  style={{
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border)',
                    borderRadius: '14px',
                    padding: '1rem',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1.4fr 1fr',
                    gap: '0.75rem',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <div className="kpi-dark-card" style={{ padding: '0.55rem 0.7rem' }}>
                      <div style={{ fontSize: '0.62rem', color: 'var(--amber)' }}>ACTIVE HOLDS</div>
                      <strong style={{ fontSize: '0.88rem' }}>{activeHolds.length} lock(s)</strong>
                    </div>
                    <div className="kpi-dark-card" style={{ padding: '0.55rem 0.7rem' }}>
                      <div style={{ fontSize: '0.62rem', color: '#38bdf8' }}>OWNED SEATS</div>
                      <strong style={{ fontSize: '0.88rem' }}>{totalOwnedSeats} seat(s)</strong>
                    </div>
                  </div>

                  <div style={{ textAlign: 'center' }}>
                    <div className="stage-box" style={{ marginBottom: '0.65rem', padding: '0.7rem' }}>
                      <div className="stage-eq">
                        <span style={{ height: '14px' }} />
                        <span style={{ height: '22px' }} />
                        <span style={{ height: '12px' }} />
                        <span style={{ height: '24px' }} />
                        <span style={{ height: '16px' }} />
                      </div>
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                      G1-G5 Atomic Row-Lock Verified
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <div className="kpi-dark-card" style={{ padding: '0.55rem 0.7rem' }}>
                      <div style={{ fontSize: '0.62rem', color: 'var(--green)' }}>CONFIRMED</div>
                      <strong style={{ fontSize: '0.88rem' }}>{confirmedBookings.length} ticket(s)</strong>
                    </div>
                    <div className="kpi-dark-card" style={{ padding: '0.55rem 0.7rem' }}>
                      <div style={{ fontSize: '0.62rem', color: 'var(--pink)' }}>FAVORITES</div>
                      <strong style={{ fontSize: '0.88rem' }}>{savedEventsList.length} saved</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="stack">
                <div className="coral-highlight-card">
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', opacity: 0.9 }}>
                    GUARANTEED SEATS
                  </div>
                  <div className="serif" style={{ fontSize: '2rem', fontWeight: 800, margin: '0.25rem 0' }}>
                    {totalOwnedSeats} Seat(s)
                  </div>
                  <div style={{ fontSize: '0.78rem', opacity: 0.92 }}>
                    Backed by instant seat return on cancellation
                  </div>
                </div>

                <div
                  className="dark-panel"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                      RESERVATION COMPLETION
                    </div>
                    <div className="serif" style={{ fontSize: '1.35rem', fontWeight: 700, margin: '0.25rem 0' }}>
                      {confirmedBookings.length} Pass(es)
                    </div>
                    <span className="badge badge-published">G1-G5 Verified</span>
                  </div>
                  <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
                    <circle cx="32" cy="32" r="26" fill="none" stroke="var(--bg-input)" strokeWidth="6" />
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="var(--pink)"
                      strokeWidth="6"
                      strokeDasharray={163}
                      strokeDashoffset={0}
                    />
                    <text
                      x="32"
                      y="36"
                      textAnchor="middle"
                      fill="currentColor"
                      fontSize="11"
                      fontWeight="800"
                    >
                      100%
                    </text>
                  </svg>
                </div>
              </div>
            </div>

            <div className="mini-cards-3">
              <div className="dark-panel">
                <div style={{ fontSize: '0.68rem', color: 'var(--pink)', fontWeight: 700 }}>
                  DEMAND MOMENTUM
                </div>
                <h4 className="serif" style={{ margin: '0.25rem 0 0.75rem' }}>
                  Live Booking Velocity
                </h4>
                <svg viewBox="0 0 260 80" style={{ width: '100%', height: '75px' }} aria-hidden="true">
                  <polyline
                    fill="none"
                    stroke="var(--pink)"
                    strokeWidth="2.5"
                    points="10,60 65,45 125,52 185,36 245,20"
                  />
                  {[
                    [10, 60],
                    [65, 45],
                    [125, 52],
                    [185, 36],
                    [245, 20],
                  ].map(([cx, cy], idx) => (
                    <circle key={idx} cx={cx} cy={cy} r="3.5" fill="var(--pink)" />
                  ))}
                </svg>
              </div>

              <div className="dark-panel">
                <div style={{ fontSize: '0.68rem', color: 'var(--pink)', fontWeight: 700 }}>
                  ACTIVITY BREAKDOWN
                </div>
                <h4 className="serif" style={{ margin: '0.25rem 0 0.9rem' }}>
                  Your Seat Activity
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', textAlign: 'center', fontSize: '0.72rem' }}>
                  <div>
                    <strong>{activeHolds.length}</strong>
                    <div style={{ height: '6px', background: 'var(--amber)', borderRadius: '999px', margin: '0.35rem 0' }} />
                    <span style={{ color: 'var(--text-muted)' }}>Holds</span>
                  </div>
                  <div>
                    <strong>{confirmedBookings.length}</strong>
                    <div style={{ height: '6px', background: 'var(--green)', borderRadius: '999px', margin: '0.35rem 0' }} />
                    <span style={{ color: 'var(--text-muted)' }}>Passes</span>
                  </div>
                  <div>
                    <strong>{totalOwnedSeats}</strong>
                    <div style={{ height: '6px', background: '#38bdf8', borderRadius: '999px', margin: '0.35rem 0' }} />
                    <span style={{ color: 'var(--text-muted)' }}>Seats</span>
                  </div>
                  <div>
                    <strong>{savedEventsList.length}</strong>
                    <div style={{ height: '6px', background: 'var(--pink)', borderRadius: '999px', margin: '0.35rem 0' }} />
                    <span style={{ color: 'var(--text-muted)' }}>Saved</span>
                  </div>
                </div>
              </div>

              <div className="dark-panel">
                <div style={{ fontSize: '0.68rem', color: 'var(--pink)', fontWeight: 700 }}>
                  REAL-TIME STREAM
                </div>
                <h4 className="serif" style={{ margin: '0.25rem 0 0.7rem' }}>
                  Pass &amp; Alert Feed
                </h4>
                {activeHolds.length === 0 && confirmedBookings.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Waiting for live seat locks or bookings...
                  </p>
                ) : (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {activeHolds.slice(0, 2).map((h) => (
                      <div key={h.id}>&#9201; Active Hold: {h.event_name} ({h.seats_count})</div>
                    ))}
                    {confirmedBookings.slice(0, 2).map((b) => (
                      <div key={b.id}>&#9989; Confirmed: {b.event_name} ({b.seats_count})</div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {hubTab === 'explorer' && (
          <div className="stack">
            <div className="dark-panel">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1rem' }}>
                {events.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    className={`city-chip ${activeHallEvent?.id === ev.id ? 'active' : ''}`}
                    onClick={() => setSelectedHallEventId(ev.id)}
                  >
                    {ev.name} ({ev.available_seats} open)
                  </button>
                ))}
              </div>
              <AuditoriumHall event={activeHallEvent} onHoldSeats={onHoldSeats} />
            </div>
          </div>
        )}

        {(hubTab === 'holds' || hubTab === 'bookings') && (
          <MyBookingsPage
            holds={holds}
            bookings={bookings}
            loading={loadingMy}
            user={user}
            getIdempotencyKey={getIdempotencyKey}
            onConfirmHold={onConfirmHold}
            onCancelHold={onCancelHold}
            onExtendHold={onExtendHold}
            onCancelBooking={onCancelBooking}
            onRefresh={onRefresh}
            notify={notify}
          />
        )}

        {hubTab === 'lab' && (
          <ConcurrencyLab
            token={token}
            bookings={bookings}
            onRefresh={onRefresh}
            notify={notify}
          />
        )}

        {hubTab === 'saved' && (
          <div className="stack">
            {savedEventsList.length === 0 ? (
              <div className="dark-panel" style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
                <p style={{ color: 'var(--text-muted)', margin: '0 0 1rem' }}>
                  You haven&apos;t saved any events yet. Tap the heart icon on any event card!
                </p>
                <button type="button" className="btn btn-pink" onClick={onBrowseEvents}>
                  Browse Events
                </button>
              </div>
            ) : (
              <div className="events-grid">
                {savedEventsList.map((ev, idx) => (
                  <article key={ev.id} className="seatura-card">
                    <div className={`seatura-card-media media-theme-${idx % 5}`}>
                      <div className="media-top">
                        <span className="media-pill">{ev.category || 'Concerts'}</span>
                        <button
                          type="button"
                          className="heart-btn saved"
                          onClick={() => onToggleSave(ev.id)}
                        >
                          &#9829;
                        </button>
                      </div>
                      <div className="media-bottom">
                        <span>{ev.venue || 'Main Auditorium'}</span>
                        <span>
                          {ev.available_seats} / {ev.total_capacity} open
                        </span>
                      </div>
                    </div>
                    <div className="seatura-card-body">
                      <h3 className="seatura-card-title">{ev.name}</h3>
                      <div className="seatura-card-footer">
                        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          {ev.available_seats} seats available
                        </span>
                        <button
                          type="button"
                          className="btn btn-white"
                          style={{ padding: '0.4rem 0.85rem', fontSize: '0.78rem' }}
                          onClick={() => onOpenDetails(ev)}
                        >
                          View Details
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {hubTab === 'host' && (
          <CreateEventPage
            token={token}
            onCreated={async () => {
              await onRefresh();
              setHubTab('overview');
            }}
            notify={notify}
          />
        )}

        {hubTab === 'settings' && (
          <div className="stack" style={{ maxWidth: '720px' }}>
            <div className="dark-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                <div
                  style={{
                    width: '46px',
                    height: '46px',
                    borderRadius: '12px',
                    background: 'var(--pink-soft)',
                    color: 'var(--pink)',
                    fontWeight: 800,
                    fontSize: '1.1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {(displayName || 'U')[0].toUpperCase()}
                </div>
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                    ACCOUNT ROLE
                  </div>
                  <div className="serif" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                    User
                  </div>
                </div>
              </div>
              <span className="badge badge-published">Verified</span>
            </div>

            <form className="dark-panel" onSubmit={handleProfileSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
                <div className="form-group">
                  <label htmlFor="prof-name">Display Name</label>
                  <input
                    id="prof-name"
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="prof-phone">Phone Number</label>
                  <input
                    id="prof-phone"
                    type="text"
                    value={draftPhone}
                    onChange={(e) => setDraftPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="prof-city">Preferred City (for event recommendations)</label>
                <input
                  id="prof-city"
                  type="text"
                  placeholder="Hyderabad"
                  value={draftCity}
                  onChange={(e) => setDraftCity(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="prof-avatar">Avatar URL (optional)</label>
                <input
                  id="prof-avatar"
                  type="url"
                  placeholder="https://..."
                  value={draftAvatar}
                  onChange={(e) => setDraftAvatar(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '1.2rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={alertBooking}
                    onChange={(e) => setAlertBooking(e.target.checked)}
                  />
                  <span>Receive booking confirmation &amp; cancellation alerts</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={alertExpiry}
                    onChange={(e) => setAlertExpiry(e.target.checked)}
                  />
                  <span>Show 120-second hold expiration warnings</span>
                </label>
              </div>

              <button type="submit" className="btn btn-pink">
                Save Profile &amp; Settings
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
