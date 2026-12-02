import { useCallback, useEffect, useRef, useState } from 'react';
import { api, API_URL } from './api';
import AuthView from './components/AuthView';
import EventsDashboard from './components/EventsDashboard';
import CreateEventPage from './components/CreateEventPage';
import ActiveHoldModal from './components/ActiveHoldModal';
import MyBookingsPage from './components/MyBookingsPage';
import ConcurrencyLab from './components/ConcurrencyLab';
import CountdownTimer from './components/CountdownTimer';

const TOKEN_KEY = 'seatlock_token';
const USER_KEY = 'seatlock_user';
const THEME_KEY = 'seatlock_theme';
const SAVED_KEY = 'seatlock_saved_events';
const SOUND_KEY = 'seatlock_sound_alerts';

function getInitials(nameOrEmail = 'U') {
  const parts = String(nameOrEmail).trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return String(nameOrEmail).slice(0, 2).toUpperCase();
}

function playChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.06, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.26);
    });
  } catch {
    // ignore browser audio restriction
  }
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'light');
  const [soundEnabled, setSoundEnabled] = useState(
    () => localStorage.getItem(SOUND_KEY) !== 'false'
  );
  const [savedEventIds, setSavedEventIds] = useState(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [tab, setTab] = useState('home');
  const [activeCategory, setActiveCategory] = useState('All');
  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [myHolds, setMyHolds] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [myLoading, setMyLoading] = useState(false);
  const [activeHold, setActiveHold] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [sseConnected, setSseConnected] = useState(false);
  const [dbHealth, setDbHealth] = useState(null);

  const idempotencyKeysRef = useRef({});
  const [, setIdempotencyMapVersion] = useState(0);
  const eventsInFlightRef = useRef(false);
  const myDataInFlightRef = useRef(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(SAVED_KEY, JSON.stringify(savedEventIds));
  }, [savedEventIds]);

  useEffect(() => {
    localStorage.setItem(SOUND_KEY, String(soundEnabled));
  }, [soundEnabled]);

  const getIdempotencyKey = useCallback((holdId) => {
    if (!idempotencyKeysRef.current[holdId]) {
      idempotencyKeysRef.current[holdId] = crypto.randomUUID();
      setIdempotencyMapVersion((v) => v + 1);
    }
    return idempotencyKeysRef.current[holdId];
  }, []);

  const notify = useCallback((type, message) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => {
      if (prev.some((t) => t.message === message && t.type === type)) {
        return prev;
      }
      return [...prev, { id, type, message }];
    });
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const handleToggleSave = useCallback((eventId) => {
    setSavedEventIds((prev) => {
      const exists = prev.includes(eventId);
      notify('info', exists ? 'Removed from Saved events.' : 'Event saved! Find it under Saved.');
      return exists ? prev.filter((id) => id !== eventId) : [...prev, eventId];
    });
  }, [notify]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken('');
    setUser(null);
    setMyHolds([]);
    setMyBookings([]);
    setWaitlist([]);
    setActiveHold(null);
    idempotencyKeysRef.current = {};
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const res = await api.getHealth();
      setDbHealth({ ok: true, latencyMs: res.latencyMs });
    } catch {
      setDbHealth({ ok: false, latencyMs: null });
    }
  }, []);

  const fetchEvents = useCallback(async ({ silent = false } = {}) => {
    if (eventsInFlightRef.current) return;
    eventsInFlightRef.current = true;
    setEventsLoading(true);
    try {
      const data = await api.getEvents();
      setEvents(data);
    } catch (err) {
      if (!silent) {
        notify('error', `Failed to load events: ${err.message}`);
      }
    } finally {
      eventsInFlightRef.current = false;
      setEventsLoading(false);
    }
  }, [notify]);

  const fetchMyData = useCallback(async ({ silent = false } = {}) => {
    if (!token || myDataInFlightRef.current) return;
    myDataInFlightRef.current = true;
    setMyLoading(true);
    try {
      const [bookingsData, waitlistData] = await Promise.all([
        api.getMyBookings(token),
        api.getMyWaitlist(token).catch(() => []),
      ]);
      setMyHolds(bookingsData.holds || []);
      setMyBookings(bookingsData.bookings || []);
      setWaitlist(waitlistData || []);
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        notify('error', 'Session expired. Please log in again.');
      } else if (!silent) {
        notify('error', `Failed to load bookings: ${err.message}`);
      }
    } finally {
      myDataInFlightRef.current = false;
      setMyLoading(false);
    }
  }, [token, handleLogout, notify]);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      fetchEvents(),
      token ? fetchMyData() : Promise.resolve(),
      checkHealth(),
    ]);
  }, [fetchEvents, fetchMyData, checkHealth, token]);

  useEffect(() => {
    checkHealth();
    if (!token) return undefined;
    fetchEvents();
    fetchMyData();
  }, [token, fetchEvents, fetchMyData, checkHealth]);

  useEffect(() => {
    if (!token) return undefined;
    const interval = setInterval(() => {
      fetchEvents({ silent: true });
      fetchMyData({ silent: true });
    }, 5000);
    return () => clearInterval(interval);
  }, [token, fetchEvents, fetchMyData]);

  useEffect(() => {
    if (!token || typeof EventSource === 'undefined') {
      setSseConnected(false);
      return undefined;
    }

    const source = new EventSource(`${API_URL}/api/events/stream`);

    source.addEventListener('connected', () => {
      setSseConnected(true);
    });

    source.addEventListener('inventory_update', () => {
      fetchEvents({ silent: true });
      fetchMyData({ silent: true });
    });

    source.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      source.close();
      setSseConnected(false);
    };
  }, [token, fetchEvents, fetchMyData]);

  const handleAuthSuccess = (newToken, newUser) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setTab('home');
  };

  const handleHoldCreated = (hold, eventName) => {
    getIdempotencyKey(hold.id);
    setActiveHold({ hold, eventName });
    fetchMyData({ silent: true });
  };

  const handleConfirmHold = async (hold, idempotencyKey) => {
    try {
      const booking = await api.confirmBooking(token, {
        hold_id: hold.id,
        idempotency_key: idempotencyKey,
      });
      if (soundEnabled) playChime();
      notify('success', `Booking confirmed for ${booking.seats_count} seat(s)!`);
      setActiveHold(null);
      await refreshAll();
    } catch (err) {
      notify('error', err.message);
      await refreshAll();
    }
  };

  const handleExtendHold = async (holdId) => {
    try {
      const updatedHold = await api.extendHold(token, holdId);
      setActiveHold((prev) => (prev ? { ...prev, hold: updatedHold } : null));
      notify('success', 'Hold extended by +1 minute!');
      await refreshAll();
    } catch (err) {
      notify('error', err.message);
      await refreshAll();
    }
  };

  const handleCancelHold = async (holdId) => {
    try {
      await api.cancelHold(token, holdId);
      notify('info', 'Hold cancelled and seats returned to event inventory.');
      setActiveHold(null);
      await refreshAll();
    } catch (err) {
      notify('error', err.message);
      await refreshAll();
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await api.cancelBooking(token, bookingId);
      notify('info', 'Booking cancelled and seats returned to event inventory.');
      await refreshAll();
    } catch (err) {
      notify('error', err.message);
      await refreshAll();
    }
  };

  const handleJoinWaitlist = async (eventId, desiredSeats) => {
    try {
      await api.joinWaitlist(token, eventId, desiredSeats);
      notify('success', 'Joined waitlist! You will be alerted as soon as seats open.');
      await fetchMyData({ silent: true });
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleLeaveWaitlist = async (eventId) => {
    try {
      await api.leaveWaitlist(token, eventId, false);
      notify('info', 'Removed from waitlist.');
      await fetchMyData({ silent: true });
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleClaimWaitlist = async (item) => {
    try {
      const hold = await api.createHold(token, {
        event_id: item.event_id,
        seats_count: item.desired_seats,
      });
      await api.leaveWaitlist(token, item.event_id, true).catch(() => {});
      if (soundEnabled) playChime();
      notify('success', `Claimed ${hold.seats_count} waitlist seat(s) for "${item.event_name}"!`);
      handleHoldCreated(hold, item.event_name);
      await refreshAll();
    } catch (err) {
      notify('error', err.message);
      await refreshAll();
    }
  };

  const activeHoldsList = myHolds.filter(
    (h) => h.status === 'ACTIVE' && new Date(h.expires_at).getTime() > Date.now()
  );
  const activeHoldCount = activeHoldsList.length;
  const dockHold = !activeHold && activeHoldsList.length > 0 ? activeHoldsList[0] : null;
  const displayName = user?.name || user?.email || 'User';

  return (
    <div className="app-shell">
      <div className="bg-canvas" aria-hidden="true">
        <div className="bg-orb bg-orb-1" />
        <div className="bg-orb bg-orb-2" />
        <div className="bg-orb bg-orb-3" />
        <div className="bg-grid" />
      </div>

      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand-wrap" onClick={() => token && setTab('home')}>
            <div className="brand-logo-box">SL</div>
            <div>
              <div className="brand-title">
                Seat<span>Lock</span>
              </div>
              <div className="brand-subtitle">Lock Seats. Zero Oversell.</div>
            </div>
          </div>

          {token && (
            <nav className="nav-tabs">
              <button
                type="button"
                className={`nav-tab ${tab === 'home' ? 'active' : ''}`}
                onClick={() => setTab('home')}
              >
                Home
              </button>
              <button
                type="button"
                className={`nav-tab ${tab === 'explore' ? 'active' : ''}`}
                onClick={() => setTab('explore')}
              >
                Explore Events
              </button>
              <button
                type="button"
                className={`nav-tab ${tab === 'bookings' ? 'active' : ''}`}
                onClick={() => {
                  setTab('bookings');
                  fetchMyData();
                }}
              >
                My Bookings
                {activeHoldCount > 0 && (
                  <span className="badge badge-active">{activeHoldCount}</span>
                )}
              </button>
              <button
                type="button"
                className={`nav-tab ${tab === 'create' ? 'active' : ''}`}
                onClick={() => setTab('create')}
              >
                + Create Event
              </button>
              <button
                type="button"
                className={`nav-tab ${tab === 'lab' ? 'active' : ''}`}
                onClick={() => setTab('lab')}
              >
                Lab
              </button>
            </nav>
          )}

          <div className="nav-user">
            {dbHealth && (
              <button
                type="button"
                className={`health-pill ${dbHealth.ok ? 'ok' : 'down'}`}
                onClick={checkHealth}
                title="Click to ping PostgreSQL health"
              >
                <span className="health-dot" />
                {dbHealth.ok ? `DB ${dbHealth.latencyMs}ms` : 'DB Offline'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.36rem 0.65rem', fontSize: '0.78rem' }}
              onClick={() => setSoundEnabled((prev) => !prev)}
              title="Toggle booking confirmation sound alerts"
            >
              {soundEnabled ? 'Sound On' : 'Muted'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.36rem 0.65rem', fontSize: '0.78rem' }}
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
            {token && (
              <>
                <span className="user-avatar-chip">
                  <span className="user-avatar-circle">{getInitials(displayName)}</span>
                  <span>{displayName}</span>
                </span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '0.4rem 0.78rem', fontSize: '0.8rem' }}
                  onClick={handleLogout}
                >
                  Log Out
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <span>{t.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              aria-label="Dismiss notification"
            >
              &times;
            </button>
          </div>
        ))}
      </div>

      <main className="container">
        {!token ? (
          <AuthView onAuthSuccess={handleAuthSuccess} notify={notify} />
        ) : tab === 'home' || tab === 'explore' ? (
          <EventsDashboard
            mode={tab}
            events={events}
            loading={eventsLoading}
            token={token}
            sseConnected={sseConnected}
            waitlist={waitlist}
            savedEventIds={savedEventIds}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
            onToggleSave={handleToggleSave}
            onRefresh={refreshAll}
            onOpenCreate={() => setTab('create')}
            onHoldCreated={handleHoldCreated}
            onJoinWaitlist={handleJoinWaitlist}
            onLeaveWaitlist={handleLeaveWaitlist}
            onClaimWaitlist={handleClaimWaitlist}
            notify={notify}
          />
        ) : tab === 'create' ? (
          <CreateEventPage
            token={token}
            onCreated={async () => {
              await refreshAll();
              setTab('home');
            }}
            notify={notify}
          />
        ) : tab === 'bookings' ? (
          <MyBookingsPage
            holds={myHolds}
            bookings={myBookings}
            loading={myLoading}
            user={user}
            getIdempotencyKey={getIdempotencyKey}
            onConfirmHold={handleConfirmHold}
            onCancelHold={handleCancelHold}
            onExtendHold={handleExtendHold}
            onCancelBooking={handleCancelBooking}
            onRefresh={refreshAll}
            notify={notify}
          />
        ) : (
          <ConcurrencyLab
            token={token}
            bookings={myBookings}
            onRefresh={refreshAll}
            notify={notify}
          />
        )}
      </main>

      <footer className="app-footer">
        <div className="footer-inner">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <div className="brand-logo-box" style={{ width: '28px', height: '28px', fontSize: '0.76rem' }}>
                SL
              </div>
              <div>
                <div className="brand-title" style={{ fontSize: '0.92rem' }}>
                  Seat<span>Lock</span>
                </div>
                <div className="brand-subtitle">Lock Seats. Zero Oversell.</div>
              </div>
            </div>
            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '0.45rem' }}>
              Built on ACID PostgreSQL transactions, FOR UPDATE SKIP LOCKED hold recovery,
              idempotent booking keys, and real-time SSE inventory streaming.
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div className="footer-pills">
              {[
                { label: 'Concerts', bg: '#e0f2fe', color: '#0369a1' },
                { label: 'Workshops', bg: '#d1fae5', color: '#059669' },
                { label: 'College Events', bg: '#fef3c7', color: '#d97706' },
                { label: 'Festivals', bg: '#ffe4e6', color: '#be123c' },
                { label: 'Sports', bg: '#ffedd5', color: '#ea580c' },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  className="footer-chip"
                  style={{
                    background: chip.bg,
                    color: chip.color,
                    border: 'none',
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    if (token) {
                      setTab('home');
                      setActiveCategory(chip.label);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
              &copy; 2026 SeatLock &bull; Atomic Event Ticketing Engine
            </div>
          </div>
        </div>
      </footer>

      {dockHold && (
        <div className="hold-dock">
          <div>
            <div style={{ fontSize: '0.82rem', opacity: 0.78 }}>
              Active Hold ({dockHold.seats_count} seats)
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
              {dockHold.event_name} &middot;{' '}
              <span style={{ color: '#fbbf24' }}>
                <CountdownTimer expiresAt={dockHold.expires_at} onExpire={refreshAll} />
              </span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-success"
            onClick={() =>
              setActiveHold({ hold: dockHold, eventName: dockHold.event_name })
            }
          >
            Confirm Now
          </button>
        </div>
      )}

      {activeHold && (
        <ActiveHoldModal
          hold={activeHold.hold}
          eventName={activeHold.eventName}
          idempotencyKey={getIdempotencyKey(activeHold.hold.id)}
          onConfirm={handleConfirmHold}
          onCancel={handleCancelHold}
          onExtend={handleExtendHold}
          onClose={() => setActiveHold(null)}
        />
      )}
    </div>
  );
}
