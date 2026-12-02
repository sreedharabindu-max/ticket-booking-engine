import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bookmark,
  CheckCircle2,
  Clock,
  Compass,
  LayoutGrid,
  LogOut,
  MapPin,
  Moon,
  PlusCircle,
  Settings,
  Sparkles,
  Sun,
  Ticket,
  UserCheck,
} from './Icons';
import AuditoriumHall from './AuditoriumHall';
import CreateEventPage from './CreateEventPage';
import MyBookingsPage from './MyBookingsPage';
import ConcurrencyLab from './ConcurrencyLab';

const CITIES = ['All Cities', 'Hyderabad', 'Bengaluru', 'Mumbai', 'Pune', 'Delhi'];

export default function AttendeeHub({
  user,
  token,
  theme,
  onToggleTheme,
  events,
  analytics,
  activeHolds,
  pastHolds,
  confirmedBookings,
  cancelledBookings,
  bookmarks,
  notifications,
  profilePrefs,
  onSaveProfilePrefs,
  onToggleBookmark,
  onBrowseDiscover,
  onHoldSeats,
  onConfirmHold,
  onCancelHold,
  onExtendHold,
  onCancelBooking,
  onCreateEvent,
  onOpenTicket,
  onSelectEvent,
  onRefresh,
  onLogout,
  busyId,
  holdingBusy,
  initialTab = 'overview',
}) {
  const [tab, setTab] = useState(initialTab); // 'overview' | 'explorer' | 'holds' | 'bookings' | 'lab' | 'saved' | 'host' | 'profile'
  const [explorerEventId, setExplorerEventId] = useState(events[0]?.id || null);

  // Local editable profile state initialized from profilePrefs
  const [displayName, setDisplayName] = useState(profilePrefs?.displayName || user?.name || '');
  const [phone, setPhone] = useState(profilePrefs?.phone || '+91 98765 43210');
  const [preferredCity, setPreferredCity] = useState(profilePrefs?.preferredCity || 'All Cities');
  const [avatarUrl, setAvatarUrl] = useState(profilePrefs?.avatarUrl || '');
  const [alertConfirmations, setAlertConfirmations] = useState(profilePrefs?.alertConfirmations ?? true);
  const [alertHoldExpiry, setAlertHoldExpiry] = useState(profilePrefs?.alertHoldExpiry ?? true);
  const [profileSavedToast, setProfileSavedToast] = useState(false);

  const selectedExplorerEvent = useMemo(() => {
    return events.find((e) => e.id === explorerEventId) || events[0] || null;
  }, [events, explorerEventId]);

  const firstName = (displayName || user?.name || 'Guest').split(' ')[0];

  const totalSeatsOwned = useMemo(
    () => confirmedBookings.reduce((sum, b) => sum + Number(b.seats_count || 1), 0),
    [confirmedBookings]
  );

  const totalConfirmedSpend = useMemo(
    () =>
      confirmedBookings.reduce(
        (sum, b) => sum + Number(b.ticket_price || 0) * Number(b.seats_count || 1),
        0
      ),
    [confirmedBookings]
  );

  const savedEvents = useMemo(
    () => events.filter((ev) => bookmarks.includes(ev.id)),
    [events, bookmarks]
  );

  const completionPct = useMemo(() => {
    const total = confirmedBookings.length + activeHolds.length;
    if (total === 0) return 100;
    return Math.round((confirmedBookings.length / total) * 100);
  }, [confirmedBookings.length, activeHolds.length]);

  function submitProfile(e) {
    e.preventDefault();
    onSaveProfilePrefs({
      displayName: displayName.trim() || user?.name || 'Attendee',
      phone: phone.trim(),
      preferredCity,
      avatarUrl: avatarUrl.trim(),
      alertConfirmations,
      alertHoldExpiry,
    });
    setProfileSavedToast(true);
    setTimeout(() => setProfileSavedToast(false), 2200);
  }

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'explorer', label: '3D Seat Explorer', icon: Compass },
    { id: 'holds', label: 'Active Holds', icon: Clock, count: activeHolds.length },
    { id: 'bookings', label: 'My Bookings', icon: Ticket, count: confirmedBookings.length },
    { id: 'lab', label: 'Concurrency Lab', icon: Activity },
    { id: 'saved', label: 'Saved Events', icon: Bookmark, count: bookmarks.length },
    { id: 'host', label: '+ Host an Event', icon: PlusCircle },
    { id: 'profile', label: 'Profile & Settings', icon: Settings },
  ];

  return (
    <div className="hub-layout">
      {/* Left Navigation Sidebar */}
      <aside className="hub-sidebar">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '4px 10px',
            cursor: 'pointer',
          }}
          onClick={onBrowseDiscover}
        >
          <span className="sl-logo-badge">SL</span>
          <span className="sl-brand-name">SEATLOCK</span>
        </div>

        <div className="hub-role-pill">ATTENDEE HUB</div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`hub-nav-item ${active ? 'active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <Icon size={16} />
                  <span>{item.label}</span>
                </span>
                {item.count > 0 && (
                  <span
                    className="mono"
                    style={{
                      fontSize: '0.7rem',
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: active ? 'rgba(3,21,14,0.22)' : 'var(--bg-input)',
                      color: active ? '#03150e' : 'var(--emerald-bright)',
                    }}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <button type="button" className="hub-nav-item" style={{ color: '#f87171', marginTop: 12 }} onClick={onLogout}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <LogOut size={16} />
            <span>Logout</span>
          </span>
        </button>
      </aside>

      {/* Main Workspace Canvas */}
      <main className="hub-main">
        {/* Topbar */}
        <header className="hub-topbar">
          <div>
            <h1 className="serif-display" style={{ margin: '0 0 4px', fontSize: '2rem' }}>
              {tab === 'profile' ? 'Profile & Personal Settings' : `Welcome back, ${firstName}`}
            </h1>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              {tab === 'profile'
                ? 'Manage your identity, city preferences, and hold expiration alerts.'
                : 'Live overview of your 120s seat locks, QR passes, saved events, and 3D Auditorium explorer.'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button type="button" className="icon-btn" onClick={onToggleTheme} title="Toggle light/dark mode">
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <button type="button" className="btn btn-dark btn-sm" onClick={onBrowseDiscover}>
              Browse Events
            </button>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '4px 12px 4px 6px',
                borderRadius: 999,
                background: 'var(--bg-panel)',
                border: '1px solid var(--border)',
              }}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={firstName}
                  style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--emerald), var(--sky))',
                    color: '#03150e',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.84rem',
                  }}
                >
                  {firstName.charAt(0).toUpperCase()}
                </div>
              )}
              <div style={{ lineHeight: 1.2 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>{displayName || user?.name}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{user?.email}</div>
              </div>
            </div>
          </div>
        </header>

        {/* OVERVIEW TAB */}
        {tab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Quick City + Shortcut Ribbon */}
            <div
              className="dark-panel"
              style={{
                padding: '12px 18px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <span className="badge-pill badge-published">
                  <Sparkles size={12} /> Preferred City: {preferredCity}
                </span>
                <span style={{ fontSize: '0.84rem', color: 'var(--text-soft)' }}>
                  {events.length} live event(s) available for instant 3D Hall booking
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" className="btn btn-emerald btn-sm" onClick={() => setTab('explorer')}>
                  Explore 3D Halls
                </button>
                <button type="button" className="btn btn-dark btn-sm" onClick={() => setTab('holds')}>
                  Active Holds ({activeHolds.length})
                </button>
                <button type="button" className="btn btn-dark btn-sm" onClick={() => setTab('bookings')}>
                  My QR Passes ({confirmedBookings.length})
                </button>
              </div>
            </div>

            {/* 4 KPI Cards */}
            <div className="kpi-grid-4">
              <div className="kpi-dark-card">
                <div className="label">Active 120s Holds</div>
                <div className="value" style={{ color: 'var(--amber)' }}>
                  {activeHolds.length}
                </div>
                <div className="sub">
                  {activeHolds.length > 0 ? 'Countdown running now' : 'No pending checkout locks'}
                </div>
              </div>
              <div className="kpi-dark-card">
                <div className="label">Confirmed Tickets</div>
                <div className="value" style={{ color: 'var(--emerald-bright)' }}>
                  {confirmedBookings.length}
                </div>
                <div className="sub">{totalSeatsOwned} guaranteed seat(s)</div>
              </div>
              <div className="kpi-dark-card">
                <div className="label">Total Confirmed Spend</div>
                <div className="value">
                  {totalConfirmedSpend > 0 ? `₹${totalConfirmedSpend.toLocaleString('en-IN')}` : 'Free'}
                </div>
                <div className="sub">100% refundable before showtime</div>
              </div>
              <div className="kpi-dark-card">
                <div className="label">Saved Favorites</div>
                <div className="value" style={{ color: 'var(--sky)' }}>
                  {bookmarks.length}
                </div>
                <div className="sub">Synced with heart bookmarks</div>
              </div>
            </div>

            {/* Split 3D Hall Explorer + Stage Preview */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18 }}>
              <div className="dark-panel">
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--emerald-bright)', fontWeight: 700, marginBottom: 6 }}>
                  INTERACTIVE HALL EXPLORER
                </div>
                <h2 className="serif-display" style={{ margin: '0 0 8px', fontSize: '1.55rem' }}>
                  3D Auditorium Hall & Seat POV
                </h2>
                <p style={{ margin: '0 0 16px', fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                  Preview your exact first-person view from any row, inspect VIP/Gold/Silver tiers, and lock seats atomically for 120s.
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
                  {events.slice(0, 6).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      className={`city-chip ${selectedExplorerEvent?.id === ev.id ? 'active' : ''}`}
                      onClick={() => setExplorerEventId(ev.id)}
                    >
                      {ev.name}
                    </button>
                  ))}
                </div>

                {selectedExplorerEvent && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 10,
                      padding: 14,
                      borderRadius: 14,
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border)',
                      textAlign: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Open</div>
                      <div className="mono" style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--emerald-bright)' }}>
                        {selectedExplorerEvent.available_seats}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Locked</div>
                      <div className="mono" style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--amber)' }}>
                        {selectedExplorerEvent.active_holds}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Booked</div>
                      <div className="mono" style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--sky)' }}>
                        {selectedExplorerEvent.confirmed_bookings}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {selectedExplorerEvent && (
                <AuditoriumHall
                  event={selectedExplorerEvent}
                  compact
                  holdingBusy={holdingBusy}
                  onHoldSeats={(ev, count) => onHoldSeats(ev, count)}
                />
              )}
            </div>

            {/* Telemetry Stage + Confirmed Value Highlight + Velocity & Activity */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.85fr', gap: 18 }}>
              <div className="dark-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div>
                    <span className="badge-pill badge-published" style={{ marginBottom: 6 }}>
                      LIVE 3D PASS TELEMETRY
                    </span>
                    <div className="serif-display" style={{ fontSize: '1.45rem', fontWeight: 700 }}>
                      Welcome, {firstName}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {confirmedBookings.length} active QR pass(es) & {activeHolds.length} pending hold(s)
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                      TOTAL CONFIRMED SPEND
                    </div>
                    <div className="serif-display" style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--amber)' }}>
                      {totalConfirmedSpend > 0 ? `₹${totalConfirmedSpend.toLocaleString('en-IN')}` : 'Free'}
                    </div>
                  </div>
                </div>

                {/* Stylized Stage Telemetry Graphic */}
                <div
                  style={{
                    borderRadius: 16,
                    background: 'radial-gradient(circle at 50% 25%, rgba(16,185,129,0.22), var(--bg-input) 70%)',
                    border: '1px solid var(--border)',
                    padding: 18,
                    display: 'grid',
                    gridTemplateColumns: '1fr auto 1fr',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="dark-panel" style={{ padding: 10 }}>
                      <div style={{ fontSize: '0.68rem', color: 'var(--amber)', fontWeight: 700 }}>ACTIVE HOLDS</div>
                      <div className="mono" style={{ fontWeight: 800 }}>{activeHolds.length} lock(s)</div>
                    </div>
                    <div className="dark-panel" style={{ padding: 10 }}>
                      <div style={{ fontSize: '0.68rem', color: 'var(--sky)', fontWeight: 700 }}>OWNED SEATS</div>
                      <div className="mono" style={{ fontWeight: 800 }}>{totalSeatsOwned} seat(s)</div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'center', padding: '0 10px' }}>
                    <div className="stage-eq" style={{ height: 34, marginBottom: 8 }}>
                      <span style={{ animationDelay: '0s' }} />
                      <span style={{ animationDelay: '0.12s' }} />
                      <span style={{ animationDelay: '0.24s' }} />
                      <span style={{ animationDelay: '0.08s' }} />
                      <span style={{ animationDelay: '0.18s' }} />
                    </div>
                    <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      G1–G5 ENGINE ONLINE
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="dark-panel" style={{ padding: 10 }}>
                      <div style={{ fontSize: '0.68rem', color: 'var(--emerald-bright)', fontWeight: 700 }}>CONFIRMED</div>
                      <div className="mono" style={{ fontWeight: 800 }}>{confirmedBookings.length} ticket(s)</div>
                    </div>
                    <div className="dark-panel" style={{ padding: 10 }}>
                      <div style={{ fontSize: '0.68rem', color: '#f59e0b', fontWeight: 700 }}>FAVORITES</div>
                      <div className="mono" style={{ fontWeight: 800 }}>{bookmarks.length} saved</div>
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="value-highlight-card">
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.1em', opacity: 0.8 }}>
                    CONFIRMED VALUE
                  </div>
                  <div className="serif-display" style={{ fontSize: '2.1rem', fontWeight: 800, margin: '6px 0' }}>
                    {totalConfirmedSpend > 0 ? `₹${totalConfirmedSpend.toLocaleString('en-IN')}` : 'Free'}
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600, opacity: 0.88 }}>
                    {totalSeatsOwned} reserved seat(s) backed by atomic cancellation & refund
                  </div>
                </div>

                <div
                  className="dark-panel"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}
                >
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                      RESERVATION COMPLETION
                    </div>
                    <div className="serif-display" style={{ fontSize: '1.35rem', fontWeight: 700, margin: '4px 0' }}>
                      {confirmedBookings.length} Pass(es)
                    </div>
                    <span className="badge-pill badge-published" style={{ fontSize: '0.66rem' }}>
                      G1–G5 Verified
                    </span>
                  </div>
                  <div
                    className="mono"
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: '50%',
                      border: '6px solid var(--emerald)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                    }}
                  >
                    {completionPct}%
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Charts & Activity */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
              <div className="dark-panel">
                <div style={{ fontSize: '0.7rem', color: 'var(--emerald-bright)', fontWeight: 800 }}>
                  DEMAND MOMENTUM
                </div>
                <div className="serif-display" style={{ fontSize: '1.18rem', fontWeight: 700, marginBottom: 10 }}>
                  Live Booking Velocity
                </div>
                <svg viewBox="0 0 260 90" width="100%" height="90">
                  <defs>
                    <linearGradient id="velGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 10 68 L 75 46 L 140 54 L 200 30 L 250 16 L 250 85 L 10 85 Z"
                    fill="url(#velGrad)"
                  />
                  <polyline
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="2.5"
                    points="10,68 75,46 140,54 200,30 250,16"
                  />
                  {[
                    [10, 68],
                    [75, 46],
                    [140, 54],
                    [200, 30],
                    [250, 16],
                  ].map(([cx, cy], idx) => (
                    <circle key={idx} cx={cx} cy={cy} r="3.5" fill="#fbbf24" stroke="#090e1a" strokeWidth="1.5" />
                  ))}
                </svg>
              </div>

              <div className="dark-panel">
                <div style={{ fontSize: '0.7rem', color: 'var(--amber)', fontWeight: 800 }}>
                  ACTIVITY BREAKDOWN
                </div>
                <div className="serif-display" style={{ fontSize: '1.18rem', fontWeight: 700, marginBottom: 14 }}>
                  Your Seat Ledger
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'flex-end', height: 82 }}>
                  {[
                    { label: 'Holds', val: activeHolds.length, color: '#f59e0b' },
                    { label: 'Passes', val: confirmedBookings.length, color: '#10b981' },
                    { label: 'Seats', val: totalSeatsOwned, color: '#0ea5e9' },
                    { label: 'Saved', val: bookmarks.length, color: '#34d399' },
                    { label: 'Alerts', val: notifications.length, color: '#a855f7' },
                  ].map((b) => (
                    <div key={b.label} style={{ textAlign: 'center' }}>
                      <div className="mono" style={{ fontSize: '0.74rem', marginBottom: 4 }}>
                        {b.val}
                      </div>
                      <div
                        style={{
                          width: 26,
                          height: Math.max(10, Math.min(48, 10 + b.val * 8)),
                          borderRadius: 8,
                          background: b.color,
                          margin: '0 auto 6px',
                        }}
                      />
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{b.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="dark-panel">
                <div style={{ fontSize: '0.7rem', color: 'var(--sky)', fontWeight: 800 }}>
                  REAL-TIME STREAM
                </div>
                <div className="serif-display" style={{ fontSize: '1.18rem', fontWeight: 700, marginBottom: 10 }}>
                  Pass & Alert Feed
                </div>
                {notifications.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Waiting for live seat locks, hold extensions, or QR bookings...
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {notifications.slice(0, 4).map((n, i) => (
                      <div key={i} style={{ fontSize: '0.78rem', color: 'var(--text-soft)' }}>
                        • {n.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3D SEAT EXPLORER TAB */}
        {tab === 'explorer' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="dark-panel">
              <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 10, color: 'var(--text-muted)' }}>
                Select Live Event Auditorium:
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {events.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    className={`city-chip ${selectedExplorerEvent?.id === ev.id ? 'active' : ''}`}
                    onClick={() => setExplorerEventId(ev.id)}
                  >
                    {ev.name} • {ev.available_seats} open
                  </button>
                ))}
              </div>
            </div>
            {selectedExplorerEvent && (
              <AuditoriumHall
                event={selectedExplorerEvent}
                holdingBusy={holdingBusy}
                onHoldSeats={(ev, count) => onHoldSeats(ev, count)}
              />
            )}
          </div>
        )}

        {/* ACTIVE HOLDS & MY BOOKINGS */}
        {(tab === 'holds' || tab === 'bookings') && (
          <MyBookingsPage
            activeHolds={activeHolds}
            pastHolds={pastHolds}
            confirmedBookings={confirmedBookings}
            cancelledBookings={cancelledBookings}
            onConfirmHold={onConfirmHold}
            onCancelHold={onCancelHold}
            onExtendHold={onExtendHold}
            onCancelBooking={onCancelBooking}
            onOpenTicket={onOpenTicket}
            busyId={busyId}
          />
        )}

        {/* CONCURRENCY LAB */}
        {tab === 'lab' && (
          <ConcurrencyLab events={events} analytics={analytics} token={token} onRefresh={onRefresh} />
        )}

        {/* SAVED EVENTS */}
        {tab === 'saved' && (
          <div className="dark-panel">
            <h2 className="serif-display" style={{ margin: '0 0 12px', fontSize: '1.5rem' }}>
              Saved Favorites ({savedEvents.length})
            </h2>
            {savedEvents.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                No bookmarked events yet. Tap the heart icon on any event in Discover to save it here.
              </p>
            ) : (
              <div className="events-grid">
                {savedEvents.map((ev) => (
                  <div key={ev.id} className="dark-panel" style={{ background: 'var(--bg-input)' }}>
                    <h3 className="serif-display" style={{ margin: '0 0 6px' }}>
                      {ev.name}
                    </h3>
                    <div style={{ fontSize: '0.82rem', color: 'var(--emerald-bright)', marginBottom: 10 }}>
                      <MapPin size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                      {ev.venue}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="btn btn-emerald btn-sm" onClick={() => onSelectEvent(ev)}>
                        View & Book
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => onToggleBookmark(ev.id)}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* HOST EVENT */}
        {tab === 'host' && (
          <CreateEventPage
            onCreate={async (payload) => {
              await onCreateEvent(payload);
              setTab('overview');
            }}
            onCancel={() => setTab('overview')}
          />
        )}

        {/* PROFILE & SETTINGS */}
        {tab === 'profile' && (
          <div style={{ maxWidth: 680, display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              className="dark-panel"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    background: 'var(--emerald-soft)',
                    border: '1px solid var(--emerald)',
                    color: 'var(--emerald-bright)',
                    fontWeight: 800,
                    fontSize: '1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {firstName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                    ACCOUNT ROLE
                  </div>
                  <div className="serif-display" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Attendee & Host
                  </div>
                </div>
              </div>
              <span className="badge-pill badge-published">
                <UserCheck size={13} /> Verified
              </span>
            </div>

            <form className="dark-panel" onSubmit={submitProfile} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                    Display Name
                  </label>
                  <input
                    className="sl-input"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                    Phone Number
                  </label>
                  <input
                    className="sl-input"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                    Preferred City (for recommendations)
                  </label>
                  <select
                    className="sl-select"
                    value={preferredCity}
                    onChange={(e) => setPreferredCity(e.target.value)}
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                    Avatar URL (optional)
                  </label>
                  <input
                    className="sl-input"
                    type="url"
                    placeholder="https://..."
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                  />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.84rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={alertConfirmations}
                  onChange={(e) => setAlertConfirmations(e.target.checked)}
                />
                Receive booking confirmation & cancellation alerts
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.84rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={alertHoldExpiry}
                  onChange={(e) => setAlertHoldExpiry(e.target.checked)}
                />
                Show 120-second hold expiration warnings
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button type="submit" className="btn btn-emerald">
                  Save Profile & Settings
                </button>
                {profileSavedToast && (
                  <span style={{ fontSize: '0.84rem', color: 'var(--emerald-bright)', fontWeight: 700 }}>
                    <CheckCircle2 size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    Saved!
                  </span>
                )}
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
