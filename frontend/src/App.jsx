import React, { useCallback, useEffect, useState } from 'react';
import { LayoutDashboard, LogOut, Moon, Sun } from './components/Icons';
import { API_URL, api } from './api';
import DiscoverPage from './components/DiscoverPage';
import AuthView from './components/AuthView';
import AttendeeHub from './components/AttendeeHub';
import EventDetailsModal from './components/EventDetailsModal';
import ActiveHoldModal from './components/ActiveHoldModal';
import TicketModal from './components/TicketModal';
import EventLedgerModal from './components/EventLedgerModal';
import SeatLockAiWidget from './components/SeatLockAiWidget';

const TOKEN_KEY = 'seatlock_token';
const USER_KEY = 'seatlock_user';
const THEME_KEY = 'seatlock_theme';
const BOOKMARKS_KEY = 'seatlock_bookmarks';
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
  const [view, setView] = useState(() => (localStorage.getItem(TOKEN_KEY) ? 'discover' : 'discover'));
  const [authMode, setAuthMode] = useState('login');
  const [hubInitialTab, setHubInitialTab] = useState('overview');

  const [events, setEvents] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [activeHolds, setActiveHolds] = useState([]);
  const [pastHolds, setPastHolds] = useState([]);
  const [confirmedBookings, setConfirmedBookings] = useState([]);
  const [cancelledBookings, setCancelledBookings] = useState([]);
  const [waitlistIds, setWaitlistIds] = useState([]);

  const [bookmarks, setBookmarks] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [profilePrefs, setProfilePrefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
    } catch {
      return {};
    }
  });

  const [notifications, setNotifications] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [activeHoldModal, setActiveHoldModal] = useState(null);
  const [ticketModal, setTicketModal] = useState(null);
  const [ledgerEvent, setLedgerEvent] = useState(null);
  const [holdingBusy, setHoldingBusy] = useState(false);
  const [busyAction, setBusyAction] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [confirmError, setConfirmError] = useState('');
  const [toast, setToast] = useState(null);

  const pushToast = useCallback((text, tone = 'info') => {
    setToast({ text, tone });
    setNotifications((prev) => [{ text, time: new Date().toLocaleTimeString() }, ...prev].slice(0, 12));
    setTimeout(() => {
      setToast((curr) => (curr && curr.text === text ? null : curr));
    }, 3600);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const loadPublic = useCallback(async () => {
    try {
      const [evList, stats] = await Promise.all([api.getEvents(), api.getAnalytics()]);
      setEvents(Array.isArray(evList) ? evList : []);
      setAnalytics(stats || null);
    } catch {
      // Backend may be warming up on Render free tier
    }
  }, []);

  const loadPrivate = useCallback(async () => {
    if (!token) {
      setActiveHolds([]);
      setPastHolds([]);
      setConfirmedBookings([]);
      setCancelledBookings([]);
      setWaitlistIds([]);
      return;
    }
    try {
      const [myData, wl] = await Promise.all([api.getMyBookings(token), api.getMyWaitlist(token)]);
      const holds = Array.isArray(myData?.holds) ? myData.holds : [];
      const bookings = Array.isArray(myData?.bookings) ? myData.bookings : [];

      const now = Date.now();
      setActiveHolds(
        holds.filter((h) => h.status === 'ACTIVE' && new Date(h.expires_at).getTime() > now)
      );
      setPastHolds(holds.filter((h) => h.status !== 'ACTIVE' || new Date(h.expires_at).getTime() <= now));
      setConfirmedBookings(bookings.filter((b) => b.status === 'CONFIRMED'));
      setCancelledBookings(bookings.filter((b) => b.status === 'CANCELLED'));
      setWaitlistIds(Array.isArray(wl) ? wl.map((w) => w.event_id) : []);
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
      }
    }
  }, [token]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadPublic(), loadPrivate()]);
  }, [loadPublic, loadPrivate]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Live SSE inventory stream
  useEffect(() => {
    const source = new EventSource(`${API_URL}/api/events/stream`);
    source.addEventListener('inventory_update', () => {
      refreshAll();
    });
    return () => {
      source.close();
    };
  }, [refreshAll]);

  function handleAuthSuccess(res) {
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    setToken(res.token);
    setUser(res.user);
    setView('dashboard');
    setHubInitialTab('overview');
    pushToast(`Welcome, ${res.user.name}!`, 'success');
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken('');
    setUser(null);
    setView('discover');
    pushToast('Signed out cleanly');
  }

  function toggleBookmark(eventId) {
    setBookmarks((prev) => {
      const next = prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId];
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      return next;
    });
  }

  function saveProfilePrefs(prefs) {
    setProfilePrefs(prefs);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(prefs));
    pushToast('Profile & preferences saved');
  }

  async function handleHoldSeats(ev, seatsCount = 1) {
    if (!token) {
      setAuthMode('login');
      setView('auth');
      pushToast('Please sign in or Continue with Google to lock seats for 120s');
      return;
    }
    setHoldingBusy(true);
    setConfirmError('');
    try {
      const hold = await api.createHold(token, {
        event_id: ev.id,
        seats_count: Number(seatsCount || 1),
      });
      setSelectedEvent(null);
      setActiveHoldModal({
        ...hold,
        event_name: ev.name,
        ticket_price: ev.ticket_price || 0,
      });
      pushToast(`Locked ${seatsCount} seat(s) for "${ev.name}" (120s TTL)`);
      await refreshAll();
    } catch (err) {
      pushToast(err.message || 'Could not hold seats', 'error');
    } finally {
      setHoldingBusy(false);
    }
  }

  async function handleConfirmHold(hold) {
    if (!token) return;
    setBusyAction('confirm');
    setBusyId(hold.id);
    setConfirmError('');
    try {
      const key = crypto.randomUUID ? crypto.randomUUID() : `sl-${Date.now()}-${Math.random()}`;
      const confirmed = await api.confirmBooking(token, { hold_id: hold.id, idempotency_key: key });
      setActiveHoldModal(null);
      await refreshAll();
      setTicketModal({
        ...confirmed,
        event_name: hold.event_name,
        ticket_price: hold.ticket_price || 0,
      });
      pushToast(`Ticket confirmed for "${hold.event_name}"!`);
    } catch (err) {
      setConfirmError(err.message || 'Confirmation failed');
    } finally {
      setBusyAction(null);
      setBusyId(null);
    }
  }

  async function handleCancelHold(hold) {
    if (!token) return;
    setBusyAction('cancel');
    setBusyId(hold.id);
    try {
      await api.cancelHold(token, hold.id);
      if (activeHoldModal?.id === hold.id) setActiveHoldModal(null);
      pushToast(`Released hold for "${hold.event_name}"`);
      await refreshAll();
    } catch (err) {
      pushToast(err.message || 'Could not release hold', 'error');
    } finally {
      setBusyAction(null);
      setBusyId(null);
    }
  }

  async function handleExtendHold(hold) {
    if (!token) return;
    setBusyAction('extend');
    setBusyId(hold.id);
    try {
      const updated = await api.extendHold(token, hold.id);
      if (activeHoldModal?.id === hold.id) {
        setActiveHoldModal((prev) => (prev ? { ...prev, expires_at: updated.expires_at } : null));
      }
      pushToast(`Extended hold by +60 seconds`);
      await refreshAll();
    } catch (err) {
      pushToast(err.message || 'Could not extend hold', 'error');
    } finally {
      setBusyAction(null);
      setBusyId(null);
    }
  }

  async function handleCancelBooking(bookingId) {
    if (!token) return;
    setBusyId(bookingId);
    try {
      await api.cancelBooking(token, bookingId);
      pushToast('Booking cancelled and seats returned to inventory');
      await refreshAll();
    } catch (err) {
      pushToast(err.message || 'Cancellation failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleWaitlist(ev) {
    if (!token) {
      setAuthMode('login');
      setView('auth');
      pushToast('Sign in to join the waitlist');
      return;
    }
    try {
      if (waitlistIds.includes(ev.id)) {
        await api.leaveWaitlist(token, ev.id);
        pushToast(`Removed from waitlist for "${ev.name}"`);
      } else {
        await api.joinWaitlist(token, ev.id, 1);
        pushToast(`Joined FIFO waitlist for "${ev.name}"`);
      }
      await refreshAll();
    } catch (err) {
      pushToast(err.message || 'Waitlist request failed', 'error');
    }
  }

  async function handleCreateEvent(payload) {
    if (!token) {
      setAuthMode('signup');
      setView('auth');
      return;
    }
    const created = await api.createEvent(token, payload);
    pushToast(`Published "${created.name}" (${created.total_capacity} seats)`);
    await refreshAll();
  }

  function jumpToSection(id) {
    if (view !== 'discover') {
      setView('discover');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  return (
    <div>
      {/* Toast Notification */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 76,
            right: 22,
            zIndex: 80,
            padding: '11px 16px',
            borderRadius: 12,
            background: toast.tone === 'error' ? '#7f1d1d' : 'var(--bg-panel)',
            border: `1px solid ${toast.tone === 'error' ? '#ef4444' : 'var(--emerald)'}`,
            color: 'var(--text)',
            fontSize: '0.84rem',
            fontWeight: 700,
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {toast.text}
        </div>
      )}

      {/* Authenticated Dashboard Hub vs Public Header (Discover / Auth) */}
      {view === 'dashboard' && user && token ? (
        <AttendeeHub
          user={user}
          token={token}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          events={events}
          analytics={analytics}
          activeHolds={activeHolds}
          pastHolds={pastHolds}
          confirmedBookings={confirmedBookings}
          cancelledBookings={cancelledBookings}
          bookmarks={bookmarks}
          notifications={notifications}
          profilePrefs={profilePrefs}
          onSaveProfilePrefs={saveProfilePrefs}
          onToggleBookmark={toggleBookmark}
          onBrowseDiscover={() => setView('discover')}
          onHoldSeats={handleHoldSeats}
          onConfirmHold={(h) => setActiveHoldModal(h)}
          onCancelHold={handleCancelHold}
          onExtendHold={handleExtendHold}
          onCancelBooking={handleCancelBooking}
          onCreateEvent={handleCreateEvent}
          onOpenTicket={(b) => setTicketModal(b)}
          onSelectEvent={(ev) => setSelectedEvent(ev)}
          onRefresh={refreshAll}
          onLogout={handleLogout}
          busyId={busyId}
          holdingBusy={holdingBusy}
          initialTab={hubInitialTab}
        />
      ) : (
        <>
          <header className="sl-header">
            <div className="sl-header-inner">
              <button
                type="button"
                className="sl-brand"
                onClick={() => {
                  setView('discover');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <span className="sl-logo-badge">SL</span>
                <span className="sl-brand-name">SEATLOCK</span>
              </button>

              <nav className="sl-nav-links">
                <button
                  type="button"
                  className={`sl-nav-link ${view === 'discover' ? 'active' : ''}`}
                  onClick={() => {
                    setView('discover');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Discover
                </button>
                <button
                  type="button"
                  className="sl-nav-link"
                  onClick={() => jumpToSection('explore-events-section')}
                >
                  Events
                </button>
                <button
                  type="button"
                  className="sl-nav-link"
                  onClick={() => jumpToSection('how-it-works-section')}
                >
                  How It Works
                </button>
                <button
                  type="button"
                  className="sl-nav-link"
                  onClick={() => jumpToSection('about-section')}
                >
                  About
                </button>
              </nav>

              <div className="sl-header-actions">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  title="Toggle light/dark mode"
                >
                  {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
                </button>

                {user && token ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-dark btn-sm"
                      onClick={() => {
                        setHubInitialTab('holds');
                        setView('dashboard');
                      }}
                    >
                      My Holds ({activeHolds.length})
                    </button>
                    <button
                      type="button"
                      className="btn btn-emerald btn-sm"
                      onClick={() => {
                        setHubInitialTab('overview');
                        setView('dashboard');
                      }}
                    >
                      <LayoutDashboard size={15} /> Dashboard
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                      <LogOut size={14} /> Log out
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="sl-nav-link"
                      onClick={() => {
                        setAuthMode('login');
                        setView('auth');
                      }}
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      className="btn btn-emerald btn-sm"
                      onClick={() => {
                        setAuthMode('signup');
                        setView('auth');
                      }}
                    >
                      Get Started
                    </button>
                  </>
                )}
              </div>
            </div>
          </header>

          {view === 'auth' ? (
            <AuthView
              initialMode={authMode}
              onAuthSuccess={handleAuthSuccess}
              onCancel={() => setView('discover')}
            />
          ) : (
            <DiscoverPage
              events={events}
              bookmarks={bookmarks}
              onToggleBookmark={toggleBookmark}
              onSelectEvent={(ev) => setSelectedEvent(ev)}
              onQuickHold={handleHoldSeats}
              holdingBusy={holdingBusy}
              onNavigateAuth={() => {
                if (user && token) {
                  setHubInitialTab('overview');
                  setView('dashboard');
                } else {
                  setAuthMode('login');
                  setView('auth');
                }
              }}
              onNavigateHost={() => {
                if (user && token) {
                  setHubInitialTab('host');
                  setView('dashboard');
                } else {
                  setAuthMode('signup');
                  setView('auth');
                }
              }}
            />
          )}
        </>
      )}

      {/* Shared Modals */}
      <EventDetailsModal
        event={selectedEvent}
        isWaitlisted={selectedEvent ? waitlistIds.includes(selectedEvent.id) : false}
        onClose={() => setSelectedEvent(null)}
        onHold={handleHoldSeats}
        onToggleWaitlist={handleToggleWaitlist}
        onOpenLedger={(ev) => {
          setSelectedEvent(null);
          setLedgerEvent(ev);
        }}
        holdingBusy={holdingBusy}
      />

      <ActiveHoldModal
        hold={activeHoldModal}
        onConfirm={handleConfirmHold}
        onCancel={handleCancelHold}
        onExtend={handleExtendHold}
        onDismiss={() => setActiveHoldModal(null)}
        busyAction={busyAction}
        confirmError={confirmError}
      />

      <TicketModal booking={ticketModal} onClose={() => setTicketModal(null)} />
      <EventLedgerModal event={ledgerEvent} onClose={() => setLedgerEvent(null)} />

      {/* Floating Concierge */}
      <SeatLockAiWidget
        events={events}
        activeHolds={activeHolds}
        onSelectEvent={(ev) => setSelectedEvent(ev)}
      />
    </div>
  );
}
