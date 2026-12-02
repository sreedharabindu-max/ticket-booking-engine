import { useCallback, useEffect, useRef, useState } from 'react';
import { api, API_URL } from './api';
import AuthView from './components/AuthView';
import EventsDashboard from './components/EventsDashboard';
import ActiveHoldModal from './components/ActiveHoldModal';
import MyBookingsPage from './components/MyBookingsPage';
import ConcurrencyLab from './components/ConcurrencyLab';
import CountdownTimer from './components/CountdownTimer';

const TOKEN_KEY = 'seatlock_token';
const USER_KEY = 'seatlock_user';
const THEME_KEY = 'seatlock_theme';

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
  const [tab, setTab] = useState('events');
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

  // Store one generated UUID idempotency_key per holdId so retries/double-clicks reuse the exact same key
  const idempotencyKeysRef = useRef({});
  const [, setIdempotencyMapVersion] = useState(0);
  const eventsInFlightRef = useRef(false);
  const myDataInFlightRef = useRef(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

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

  // Real-time Server-Sent Events stream for instant multi-tab inventory updates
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
          <div className="brand">
            <span className="brand-dot" />
            <span>SeatLock</span>
          </div>

          {token && (
            <nav className="nav-tabs">
              <button
                type="button"
                className={`nav-tab ${tab === 'events' ? 'active' : ''}`}
                onClick={() => setTab('events')}
              >
                Events Dashboard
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
                className={`nav-tab ${tab === 'lab' ? 'active' : ''}`}
                onClick={() => setTab('lab')}
              >
                Concurrency Lab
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
              style={{ padding: '0.4rem 0.72rem', fontSize: '0.82rem' }}
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              title="Toggle Light / Dark theme"
            >
              {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
            </button>
            {token && (
              <>
                <span className="user-pill">
                  <strong>{user?.name || user?.email}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-secondary"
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
        ) : tab === 'events' ? (
          <EventsDashboard
            events={events}
            loading={eventsLoading}
            token={token}
            sseConnected={sseConnected}
            waitlist={waitlist}
            onRefresh={refreshAll}
            onHoldCreated={handleHoldCreated}
            onJoinWaitlist={handleJoinWaitlist}
            onLeaveWaitlist={handleLeaveWaitlist}
            onClaimWaitlist={handleClaimWaitlist}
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

      {dockHold && (
        <div className="hold-dock">
          <div>
            <div style={{ fontSize: '0.82rem', opacity: 0.78 }}>Active Hold ({dockHold.seats_count} seats)</div>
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
