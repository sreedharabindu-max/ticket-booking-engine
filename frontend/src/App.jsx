import { useCallback, useEffect, useRef, useState } from 'react';
import { api, API_URL } from './api';
import AuthView from './components/AuthView';
import MarketplacePage from './components/MarketplacePage';
import TicketStudio from './components/TicketStudio';
import MyBookingsPage from './components/MyBookingsPage';
import CreateEventPage from './components/CreateEventPage';
import ConcurrencyLab from './components/ConcurrencyLab';
import ActiveHoldModal from './components/ActiveHoldModal';
import EventLedgerModal from './components/EventLedgerModal';
import CountdownTimer from './components/CountdownTimer';

const TOKEN_KEY = 'seatlock_token';
const USER_KEY = 'seatlock_user';
const THEME_KEY = 'seatlock_v2_theme';
const SAVED_KEY = 'seatlock_saved_events';
const SOUND_KEY = 'seatlock_sound_alerts';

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
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.25);
    });
  } catch {
    // ignore audio restriction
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

  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'daylight');
  const [soundEnabled, setSoundEnabled] = useState(
    () => localStorage.getItem(SOUND_KEY) !== 'false'
  );
  const [view, setView] = useState('marketplace');
  const [authMode, setAuthMode] = useState('login');

  const [events, setEvents] = useState([]);
  const [studioEventId, setStudioEventId] = useState(null);
  const [myHolds, setMyHolds] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [myLoading, setMyLoading] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [dbHealth, setDbHealth] = useState(null);

  const [savedEventIds, setSavedEventIds] = useState(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [activeHold, setActiveHold] = useState(null);
  const [ledgerEvent, setLedgerEvent] = useState(null);
  const [toasts, setToasts] = useState([]);

  const searchInputRef = useRef(null);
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

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveHold(null);
        setLedgerEvent(null);
      } else if (
        e.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '')
      ) {
        if (view === 'marketplace' && searchInputRef.current) {
          e.preventDefault();
          searchInputRef.current.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view]);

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
      if (prev.some((t) => t.message === message && t.type === type)) return prev;
      return [...prev, { id, type, message }];
    });
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const handleToggleSave = useCallback(
    (eventId) => {
      setSavedEventIds((prev) => {
        const exists = prev.includes(eventId);
        notify('info', exists ? 'Removed from Saved.' : 'Bookmarked event!');
        return exists ? prev.filter((id) => id !== eventId) : [...prev, eventId];
      });
    },
    [notify]
  );

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken('');
    setUser(null);
    setMyHolds([]);
    setMyBookings([]);
    setWaitlist([]);
    setActiveHold(null);
    setView('marketplace');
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

  const fetchEvents = useCallback(
    async ({ silent = false } = {}) => {
      if (eventsInFlightRef.current) return;
      eventsInFlightRef.current = true;
      try {
        const data = await api.getEvents();
        setEvents(data);
      } catch (err) {
        if (!silent) notify('error', `Failed to load events: ${err.message}`);
      } finally {
        eventsInFlightRef.current = false;
      }
    },
    [notify]
  );

  const fetchMyData = useCallback(
    async ({ silent = false } = {}) => {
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
          notify('error', 'Session expired. Please sign in again.');
        } else if (!silent) {
          notify('error', `Failed to load bookings: ${err.message}`);
        }
      } finally {
        myDataInFlightRef.current = false;
        setMyLoading(false);
      }
    },
    [token, handleLogout, notify]
  );

  const refreshAll = useCallback(async () => {
    await Promise.all([
      fetchEvents({ silent: true }),
      token ? fetchMyData({ silent: true }) : Promise.resolve(),
      checkHealth(),
    ]);
  }, [fetchEvents, fetchMyData, checkHealth, token]);

  useEffect(() => {
    checkHealth();
    fetchEvents({ silent: true });
    if (token) fetchMyData({ silent: true });
  }, [token, fetchEvents, fetchMyData, checkHealth]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchEvents({ silent: true });
      if (token) fetchMyData({ silent: true });
    }, 5000);
    return () => clearInterval(interval);
  }, [token, fetchEvents, fetchMyData]);

  useEffect(() => {
    if (typeof EventSource === 'undefined') {
      setSseConnected(false);
      return undefined;
    }
    const source = new EventSource(`${API_URL}/api/events/stream`);
    source.addEventListener('connected', () => setSseConnected(true));
    source.addEventListener('inventory_update', () => {
      fetchEvents({ silent: true });
      if (token) fetchMyData({ silent: true });
    });
    source.onerror = () => setSseConnected(false);
    return () => {
      source.close();
      setSseConnected(false);
    };
  }, [token, fetchEvents, fetchMyData]);

  const requireAuth = (mode = 'login') => {
    setAuthMode(mode);
    setView('auth');
  };

  const navigateProtected = (target) => {
    if (!token) {
      requireAuth('login');
      return;
    }
    setView(target);
  };

  const handleAuthSuccess = (newToken, newUser) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setView('marketplace');
  };

  const handleHoldSeats = async (event, seatsCount) => {
    if (!token) {
      requireAuth('login');
      return;
    }
    try {
      const hold = await api.createHold(token, {
        event_id: event.id,
        seats_count: seatsCount,
      });
      getIdempotencyKey(hold.id);
      setActiveHold({ hold, eventName: event.name });
      notify('success', `Locked ${hold.seats_count} seat(s) for 120s!`);
      await refreshAll();
    } catch (err) {
      notify('error', err.message);
      await refreshAll();
    }
  };

  const handleConfirmHold = async (hold, idempotencyKey) => {
    try {
      const booking = await api.confirmBooking(token, {
        hold_id: hold.id,
        idempotency_key: idempotencyKey,
      });
      if (soundEnabled) playChime();
      notify('success', `Confirmed ${booking.seats_count} seat(s)! Pass ready.`);
      setActiveHold(null);
      await refreshAll();
    } catch (err) {
      notify('error', err.message);
      await refreshAll();
    }
  };

  const handleExtendHold = async (holdId) => {
    try {
      const updated = await api.extendHold(token, holdId);
      setActiveHold((prev) => (prev ? { ...prev, hold: updated } : null));
      notify('success', 'Hold extended by +60 seconds!');
      await refreshAll();
    } catch (err) {
      notify('error', err.message);
      await refreshAll();
    }
  };

  const handleCancelHold = async (holdId) => {
    try {
      await api.cancelHold(token, holdId);
      notify('info', 'Hold cancelled and seats restored.');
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
      notify('info', 'Booking cancelled and seats returned.');
      await refreshAll();
    } catch (err) {
      notify('error', err.message);
      await refreshAll();
    }
  };

  const handleJoinWaitlist = async (eventId, desiredSeats) => {
    try {
      await api.joinWaitlist(token, eventId, desiredSeats);
      notify('success', 'Joined waitlist! You will be alerted when seats open.');
      await fetchMyData({ silent: true });
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleLeaveWaitlist = async (eventId) => {
    try {
      await api.leaveWaitlist(token, eventId, false);
      notify('info', 'Left waitlist.');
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
      getIdempotencyKey(hold.id);
      setActiveHold({ hold, eventName: item.event_name });
      notify('success', `Claimed ${hold.seats_count} waitlist seat(s)!`);
      await refreshAll();
    } catch (err) {
      notify('error', err.message);
      await refreshAll();
    }
  };

  const activeHoldsList = myHolds.filter(
    (h) => h.status === 'ACTIVE' && new Date(h.expires_at).getTime() > Date.now()
  );
  const dockHold = !activeHold && activeHoldsList.length > 0 ? activeHoldsList[0] : null;

  return (
    <div>
      <header className="cmd-header">
        <div className="cmd-header-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => setView('marketplace')}
          >
            <span className="brand-cube">SL</span>
            <div style={{ textAlign: 'left' }}>
              <div className="display-font" style={{ fontWeight: 700, fontSize: '1rem', lineHeight: 1.1 }}>
                SeatLock
              </div>
              <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                Atomic Ticketing Workspace
              </div>
            </div>
          </button>

          <nav className="cmd-nav">
            <button
              type="button"
              className={`cmd-tab ${view === 'marketplace' ? 'active' : ''}`}
              onClick={() => setView('marketplace')}
            >
              Live Marketplace
            </button>
            <button
              type="button"
              className={`cmd-tab ${view === 'studio' ? 'active' : ''}`}
              onClick={() => setView('studio')}
            >
              Ticket Studio
            </button>
            <button
              type="button"
              className={`cmd-tab ${view === 'passbook' ? 'active' : ''}`}
              onClick={() => navigateProtected('passbook')}
            >
              Passbook &amp; Holds
              {activeHoldsList.length > 0 && (
                <span className="tag-pill tag-amber" style={{ padding: '0.1rem 0.42rem' }}>
                  {activeHoldsList.length}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`cmd-tab ${view === 'host' ? 'active' : ''}`}
              onClick={() => navigateProtected('host')}
            >
              + Host Event
            </button>
            <button
              type="button"
              className={`cmd-tab ${view === 'lab' ? 'active' : ''}`}
              onClick={() => navigateProtected('lab')}
            >
              Stress Lab
            </button>
          </nav>

          <div className="cmd-right">
            <span
              className={`status-chip ${sseConnected ? 'live' : ''}`}
              title="Real-time Server-Sent Events inventory stream"
            >
              <span className="pulse-dot" />
              {sseConnected ? 'SSE LIVE' : '5s SYNC'}
            </span>

            {dbHealth && (
              <button
                type="button"
                className={`status-chip ${dbHealth.ok ? 'live' : 'down'}`}
                onClick={checkHealth}
                title="Click to check PostgreSQL latency"
              >
                {dbHealth.ok ? `DB ${dbHealth.latencyMs}ms` : 'DB Offline'}
              </button>
            )}

            <button
              type="button"
              className="status-chip"
              onClick={() => setSoundEnabled((s) => !s)}
              title="Toggle booking chime"
            >
              {soundEnabled ? 'Sound On' : 'Muted'}
            </button>

            <button
              type="button"
              className="status-chip"
              onClick={() => setTheme((t) => (t === 'daylight' ? 'midnight' : 'daylight'))}
              title="Switch Daylight / Midnight Theme"
            >
              {theme === 'daylight' ? 'Midnight' : 'Daylight'}
            </button>

            {token ? (
              <>
                <span className="status-chip" style={{ cursor: 'default', color: 'var(--text)' }}>
                  {user?.name || user?.email}
                </span>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '0.35rem 0.72rem', fontSize: '0.78rem' }}
                  onClick={handleLogout}
                >
                  Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-cobalt"
                style={{ padding: '0.38rem 0.85rem', fontSize: '0.8rem' }}
                onClick={() => requireAuth('login')}
              >
                Sign In
              </button>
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
            >
              &times;
            </button>
          </div>
        ))}
      </div>

      <main className="workspace">
        {view === 'auth' ? (
          <AuthView
            key={authMode}
            initialMode={authMode}
            onAuthSuccess={handleAuthSuccess}
            notify={notify}
          />
        ) : view === 'studio' ? (
          <TicketStudio
            events={events}
            selectedEventId={studioEventId}
            onSelectEventId={setStudioEventId}
            onHoldSeats={handleHoldSeats}
          />
        ) : view === 'passbook' && token ? (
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
        ) : view === 'host' && token ? (
          <CreateEventPage
            token={token}
            onCreated={async () => {
              await refreshAll();
              setView('marketplace');
            }}
            notify={notify}
          />
        ) : view === 'lab' && token ? (
          <ConcurrencyLab
            token={token}
            bookings={myBookings}
            onRefresh={refreshAll}
            notify={notify}
          />
        ) : (
          <MarketplacePage
            events={events}
            savedEventIds={savedEventIds}
            waitlist={waitlist}
            token={token}
            searchInputRef={searchInputRef}
            onToggleSave={handleToggleSave}
            onHoldSeats={handleHoldSeats}
            onJoinWaitlist={handleJoinWaitlist}
            onLeaveWaitlist={handleLeaveWaitlist}
            onClaimWaitlist={handleClaimWaitlist}
            onOpenLedger={(ev) => setLedgerEvent(ev)}
            onOpenHost={() => navigateProtected('host')}
            onRequireAuth={() => requireAuth('login')}
            onRefresh={refreshAll}
            notify={notify}
          />
        )}
      </main>

      {dockHold && (
        <div className="hold-dock">
          <div>
            <div style={{ fontSize: '0.72rem', opacity: 0.85 }}>
              Active Hold ({dockHold.seats_count} seats)
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
              {dockHold.event_name} &bull;{' '}
              <CountdownTimer expiresAt={dockHold.expires_at} onExpire={refreshAll} />
            </div>
          </div>
          <button
            type="button"
            className="btn btn-emerald"
            style={{ padding: '0.38rem 0.85rem', fontSize: '0.78rem' }}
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

      {ledgerEvent && (
        <EventLedgerModal
          event={ledgerEvent}
          onClose={() => setLedgerEvent(null)}
        />
      )}
    </div>
  );
}
