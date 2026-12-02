import { useCallback, useEffect, useRef, useState } from 'react';
import { api, API_URL } from './api';
import AuthView from './components/AuthView';
import DiscoverPage from './components/DiscoverPage';
import AttendeeHub from './components/AttendeeHub';
import ActiveHoldModal from './components/ActiveHoldModal';
import EventDetailsModal from './components/EventDetailsModal';
import SeatMapModal from './components/SeatMapModal';
import EventLedgerModal from './components/EventLedgerModal';
import SeatLockAiWidget from './components/SeatLockAiWidget';
import CountdownTimer from './components/CountdownTimer';

const TOKEN_KEY = 'seatlock_token';
const USER_KEY = 'seatlock_user';
const THEME_KEY = 'seatlock_theme';
const SAVED_KEY = 'seatlock_saved_events';
const PROFILE_KEY = 'seatlock_profile';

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

  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'dark');
  const [page, setPage] = useState('discover');
  const [authInitialMode, setAuthInitialMode] = useState('login');
  const [hubTab, setHubTab] = useState('overview');

  const [events, setEvents] = useState([]);
  const [myHolds, setMyHolds] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [myLoading, setMyLoading] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);

  const [savedEventIds, setSavedEventIds] = useState(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [profile, setProfile] = useState(() => {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      return raw
        ? JSON.parse(raw)
        : {
            displayName: '',
            phone: '+91 98765 43210',
            preferredCity: 'All Cities',
            avatarUrl: '',
            alertBooking: true,
            alertExpiry: true,
          };
    } catch {
      return {
        displayName: '',
        phone: '+91 98765 43210',
        preferredCity: 'All Cities',
        avatarUrl: '',
        alertBooking: true,
        alertExpiry: true,
      };
    }
  });

  const [activeHold, setActiveHold] = useState(null);
  const [detailsEvent, setDetailsEvent] = useState(null);
  const [seatMapEvent, setSeatMapEvent] = useState(null);
  const [ledgerEvent, setLedgerEvent] = useState(null);
  const [toasts, setToasts] = useState([]);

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

  const handleSaveProfile = useCallback((nextProfile) => {
    setProfile(nextProfile);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
  }, []);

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
        notify('info', exists ? 'Removed from Saved Events.' : 'Saved to Favorites!');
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
    setPage('discover');
    idempotencyKeysRef.current = {};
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
    await Promise.all([fetchEvents({ silent: true }), token ? fetchMyData({ silent: true }) : Promise.resolve()]);
  }, [fetchEvents, fetchMyData, token]);

  useEffect(() => {
    fetchEvents({ silent: true });
    if (token) fetchMyData({ silent: true });
  }, [token, fetchEvents, fetchMyData]);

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

  const handleNavigate = (target) => {
    if (target === 'dashboard') {
      if (!token) {
        setAuthInitialMode('login');
        setPage('auth');
        return;
      }
      setHubTab('overview');
      setPage('dashboard');
      return;
    }
    if (target === 'host') {
      if (!token) {
        setAuthInitialMode('login');
        setPage('auth');
        return;
      }
      setHubTab('host');
      setPage('dashboard');
      return;
    }
    if (target === 'holds' || target === 'lab') {
      if (!token) {
        setAuthInitialMode('login');
        setPage('auth');
        return;
      }
      setHubTab(target);
      setPage('dashboard');
      return;
    }
    setPage(target);
  };

  const handleAuthSuccess = (newToken, newUser) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setHubTab('overview');
    setPage('dashboard');
  };

  const handleHoldSeats = async (event, seatsCount) => {
    if (!token) {
      setAuthInitialMode('login');
      setPage('auth');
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
      notify('info', 'Booking cancelled and seats restored.');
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
  const confirmedBookingsList = myBookings.filter((b) => b.status === 'CONFIRMED');
  const dockHold = !activeHold && activeHoldsList.length > 0 ? activeHoldsList[0] : null;

  const scrollToSection = (id) => {
    setPage('discover');
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <div>
      {page !== 'dashboard' && (
        <header className="top-nav">
          <div className="top-nav-inner">
            <button
              type="button"
              className="brand-mark"
              onClick={() => setPage('discover')}
            >
              <span style={{ color: 'var(--pink)', fontSize: '1.15rem' }}>&#127903;</span>
              <span className="brand-wordmark">SEATLOCK</span>
            </button>

            <nav className="top-nav-links">
              <button
                type="button"
                className={`top-nav-link ${page === 'discover' ? 'active' : ''}`}
                onClick={() => setPage('discover')}
              >
                Discover
              </button>
              <button
                type="button"
                className={`top-nav-link ${page === 'events' ? 'active' : ''}`}
                onClick={() => setPage('events')}
              >
                Events
              </button>
              <button
                type="button"
                className="top-nav-link"
                onClick={() => scrollToSection('how-it-works')}
              >
                How It Works
              </button>
              <button
                type="button"
                className="top-nav-link"
                onClick={() => scrollToSection('about-section')}
              >
                About
              </button>
            </nav>

            <div className="top-nav-actions">
              <button
                type="button"
                className="icon-circle-btn"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                title="Toggle Dark / Light Theme"
              >
                {theme === 'dark' ? '\u2600' : '\u263E'}
              </button>

              {token ? (
                <>
                  <button
                    type="button"
                    className="btn btn-dark"
                    style={{ padding: '0.42rem 0.9rem', fontSize: '0.8rem' }}
                    onClick={() => handleNavigate('holds')}
                  >
                    My Holds ({activeHoldsList.length})
                  </button>
                  <button
                    type="button"
                    className="btn btn-white"
                    style={{ padding: '0.42rem 0.95rem', fontSize: '0.8rem' }}
                    onClick={() => handleNavigate('dashboard')}
                  >
                    Dashboard
                  </button>
                  <button
                    type="button"
                    className="btn btn-dark"
                    style={{ padding: '0.42rem 0.85rem', fontSize: '0.8rem' }}
                    onClick={handleLogout}
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="top-nav-link"
                    onClick={() => {
                      setAuthInitialMode('login');
                      setPage('auth');
                    }}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    className="btn btn-pink"
                    style={{ padding: '0.44rem 1rem', fontSize: '0.8rem' }}
                    onClick={() => {
                      setAuthInitialMode('signup');
                      setPage('auth');
                    }}
                  >
                    Get Started
                  </button>
                </>
              )}
            </div>
          </div>
        </header>
      )}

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

      {page === 'auth' ? (
        <AuthView
          key={authInitialMode}
          initialMode={authInitialMode}
          onAuthSuccess={handleAuthSuccess}
          notify={notify}
        />
      ) : page === 'dashboard' && token ? (
        <AttendeeHub
          hubTab={hubTab}
          setHubTab={setHubTab}
          user={user}
          token={token}
          events={events}
          holds={myHolds}
          bookings={myBookings}
          waitlist={waitlist}
          savedEventIds={savedEventIds}
          profile={profile}
          onSaveProfile={handleSaveProfile}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          sseConnected={sseConnected}
          loadingMy={myLoading}
          getIdempotencyKey={getIdempotencyKey}
          onConfirmHold={handleConfirmHold}
          onCancelHold={handleCancelHold}
          onExtendHold={handleExtendHold}
          onCancelBooking={handleCancelBooking}
          onHoldSeats={handleHoldSeats}
          onToggleSave={handleToggleSave}
          onOpenDetails={(ev) => setDetailsEvent(ev)}
          onBrowseEvents={() => setPage('events')}
          onRefresh={refreshAll}
          onLogout={handleLogout}
          notify={notify}
        />
      ) : (
        <DiscoverPage
          mode={page === 'events' ? 'events' : 'discover'}
          events={events}
          savedEventIds={savedEventIds}
          waitlist={waitlist}
          token={token}
          onToggleSave={handleToggleSave}
          onOpenDetails={(ev) => setDetailsEvent(ev)}
          onHoldSeats={handleHoldSeats}
          onNavigate={handleNavigate}
          onRequireAuth={() => {
            setAuthInitialMode('login');
            setPage('auth');
          }}
          onClaimWaitlist={handleClaimWaitlist}
        />
      )}

      {dockHold && (
        <div className="hold-dock">
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Active Hold ({dockHold.seats_count} seats)
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
              {dockHold.event_name} &bull;{' '}
              <span style={{ color: 'var(--amber)' }}>
                <CountdownTimer expiresAt={dockHold.expires_at} onExpire={refreshAll} />
              </span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-pink"
            style={{ padding: '0.38rem 0.85rem', fontSize: '0.78rem' }}
            onClick={() =>
              setActiveHold({ hold: dockHold, eventName: dockHold.event_name })
            }
          >
            Confirm
          </button>
        </div>
      )}

      <SeatLockAiWidget
        events={events}
        activeHolds={activeHoldsList}
        confirmedBookings={confirmedBookingsList}
        onNavigate={handleNavigate}
      />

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

      {detailsEvent && (
        <EventDetailsModal
          event={events.find((e) => e.id === detailsEvent.id) || detailsEvent}
          isSaved={savedEventIds.includes(detailsEvent.id)}
          token={token}
          waitlistEntry={waitlist.find((w) => w.event_id === detailsEvent.id)}
          onToggleSave={() => handleToggleSave(detailsEvent.id)}
          onHoldSeats={handleHoldSeats}
          onJoinWaitlist={handleJoinWaitlist}
          onLeaveWaitlist={handleLeaveWaitlist}
          onOpenSeatMap={(ev) => setSeatMapEvent(ev)}
          onOpenLedger={(ev) => setLedgerEvent(ev)}
          onRequireAuth={() => {
            setAuthInitialMode('login');
            setPage('auth');
          }}
          onClose={() => setDetailsEvent(null)}
          notify={notify}
        />
      )}

      {seatMapEvent && (
        <SeatMapModal
          event={events.find((e) => e.id === seatMapEvent.id) || seatMapEvent}
          onHoldSeats={handleHoldSeats}
          onClose={() => setSeatMapEvent(null)}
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
