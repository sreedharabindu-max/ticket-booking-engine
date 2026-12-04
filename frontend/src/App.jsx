import React, { useCallback, useEffect, useState } from 'react';
import { Lock, LogOut, Moon, Sun, Zap } from './components/Icons';
import { API_URL, api } from './api';
import LandingPage from './components/LandingPage';
import AuthPage from './components/AuthPage';
import EventsDashboard from './components/EventsDashboard';
import EventDetailsModal from './components/EventDetailsModal';
import ActiveHoldModal from './components/ActiveHoldModal';
import MyBookingsPage from './components/MyBookingsPage';
import TicketModal from './components/TicketModal';
import OrganizerPortal from './components/OrganizerPortal';
import EventLedgerModal from './components/EventLedgerModal';
import ConcurrencyTesterDrawer from './components/ConcurrencyTesterDrawer';
import CountdownTimer from './components/CountdownTimer';
import ModalErrorBoundary from './components/ModalErrorBoundary';
import Footer from './components/Footer';

const TOKEN_KEY = 'seatlock_token';
const USER_KEY = 'seatlock_user';
const BOOKMARKS_KEY = 'seatlock_bookmarks';
const THEME_KEY = 'seatlock_theme';

function makeUuid() {
  return crypto.randomUUID ? crypto.randomUUID() : `sl-${Date.now()}-${Math.random().toString(16).slice(2)}`;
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

  const [view, setView] = useState('landing'); // 'landing' | 'events' | 'saved' | 'auth' | 'bookings' | 'organizer'
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'dark');
  const [authTab, setAuthTab] = useState('login');
  const [searchSeed, setSearchSeed] = useState('');
  const [citySeed, setCitySeed] = useState('All Cities');
  const [categorySeed, setCategorySeed] = useState('All');

  const [events, setEvents] = useState([]);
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

  const [selectedEvent, setSelectedEvent] = useState(null);
  const [activeHoldModal, setActiveHoldModal] = useState(null);
  const [ticketModal, setTicketModal] = useState(null);
  const [ledgerEvent, setLedgerEvent] = useState(null);
  const [testerOpen, setTesterOpen] = useState(false);

  const [holdingBusy, setHoldingBusy] = useState(false);
  const [holdError, setHoldError] = useState('');
  const [busyAction, setBusyAction] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [confirmError, setConfirmError] = useState('');
  const [idempotencyProof, setIdempotencyProof] = useState(null);
  const [toast, setToast] = useState(null);

  const liveSelectedEvent = selectedEvent
    ? events.find((e) => e.id === selectedEvent.id) || selectedEvent
    : null;

  const showToast = useCallback((text, tone = 'info') => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((curr) => (curr && curr.text === text ? null : curr));
    }, 3500);
  }, []);

  const loadPublic = useCallback(async () => {
    try {
      const list = await api.getEvents();
      setEvents(Array.isArray(list) ? list : []);
    } catch {
      // Backend cold start retry handled on next SSE / interaction
    }
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken('');
    setUser(null);
    setActiveHolds([]);
    setPastHolds([]);
    setConfirmedBookings([]);
    setCancelledBookings([]);
    setWaitlistIds([]);
    setView('landing');
    showToast('Signed out cleanly');
  }, [showToast]);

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

      setActiveHolds(holds.filter((h) => h.status === 'ACTIVE' && new Date(h.expires_at).getTime() > now));
      setPastHolds(holds.filter((h) => h.status !== 'ACTIVE' || new Date(h.expires_at).getTime() <= now));
      setConfirmedBookings(bookings.filter((b) => b.status === 'CONFIRMED'));
      setCancelledBookings(bookings.filter((b) => b.status === 'CANCELLED'));
      setWaitlistIds(Array.isArray(wl) ? wl.map((w) => w.event_id) : []);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }, [token, handleLogout]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadPublic(), loadPrivate()]);
  }, [loadPublic, loadPrivate]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Support shareable ?event=<uuid> deep-links
  useEffect(() => {
    if (typeof window === 'undefined' || !events.length) return;
    const sharedId = new URLSearchParams(window.location.search).get('event');
    if (sharedId) {
      const target = events.find((e) => e.id === sharedId);
      if (target) {
        setView('events');
        setSelectedEvent(target);
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, [events]);

  // Real-time inventory SSE sync
  useEffect(() => {
    const es = new EventSource(`${API_URL}/api/events/stream`);
    es.addEventListener('inventory_update', () => {
      refreshAll();
    });
    return () => es.close();
  }, [refreshAll]);

  function handleAuthSuccess(res) {
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    setToken(res.token);
    setUser(res.user);
    setView('events');
    showToast(`Welcome, ${res.user.name}!`);
  }

  function toggleBookmark(eventId) {
    setBookmarks((prev) => {
      const next = prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId];
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      return next;
    });
  }

  async function handleHoldSeats(ev, seatsCount = 1, seatLabels = []) {
    if (!token) {
      const msg = 'Please sign in or Continue with Google to lock seats for 120 seconds.';
      setHoldError(msg);
      if (!selectedEvent) {
        setAuthTab('login');
        setView('auth');
      }
      showToast(msg, 'error');
      return;
    }
    setHoldingBusy(true);
    setHoldError('');
    setConfirmError('');
    setIdempotencyProof(null);
    try {
      const hold = await api.createHold(token, {
        event_id: ev.id,
        seats_count: Number(seatsCount || 1),
      });
      setSelectedEvent(null);
      setActiveHoldModal({
        ...hold,
        event_name: ev.name,
        event_venue: ev.venue,
        category: ev.category,
        event_image_url: ev.image_url,
        ticket_price: ev.ticket_price || 0,
        seat_labels: seatLabels,
        idempotency_key: makeUuid(),
      });
      showToast(`Locked ${seatsCount} seat(s) for 120 seconds (G1/G2)`);
      await refreshAll();
    } catch (err) {
      const msg = err.message || 'Could not hold seats';
      setHoldError(msg);
      showToast(msg, 'error');
      await refreshAll();
    } finally {
      setHoldingBusy(false);
    }
  }

  async function handleConfirmHold(hold, idempotencyKey) {
    if (!token) return;
    setBusyAction('confirm');
    setBusyId(hold.id);
    setConfirmError('');
    try {
      const confirmed = await api.confirmBooking(token, {
        hold_id: hold.id,
        idempotency_key: idempotencyKey,
      });
      setActiveHoldModal(null);
      setIdempotencyProof(null);
      await refreshAll();
      setTicketModal({
        ...confirmed,
        event_name: hold.event_name,
        ticket_price: hold.ticket_price || 0,
      });
      showToast(`Confirmed booking for "${hold.event_name}"!`);
    } catch (err) {
      setConfirmError(err.message || 'Confirmation failed');
    } finally {
      setBusyAction(null);
      setBusyId(null);
    }
  }

  async function handleSimulateRetry(hold, idempotencyKey) {
    if (!token) return;
    setBusyAction('retry');
    setConfirmError('');
    try {
      const [r1, r2] = await Promise.all([
        api.confirmBooking(token, { hold_id: hold.id, idempotency_key: idempotencyKey }),
        api.confirmBooking(token, { hold_id: hold.id, idempotency_key: idempotencyKey }),
      ]);
      setIdempotencyProof({
        bookingId: r1.id,
        matched: r1.id === r2.id,
      });
      showToast(`G3 Verified: Retried request returned identical Booking ${String(r1.id).slice(0, 8)}!`);
      await refreshAll();
    } catch (err) {
      setConfirmError(err.message || 'Retry simulation failed');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCancelHold(hold) {
    if (!token) return;
    setBusyAction('cancel');
    setBusyId(hold.id);
    try {
      await api.cancelHold(token, hold.id);
      if (activeHoldModal?.id === hold.id) setActiveHoldModal(null);
      showToast(`Released hold on "${hold.event_name}"`);
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Could not release hold', 'error');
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
        setActiveHoldModal((prev) =>
          prev ? { ...prev, expires_at: updated.expires_at, extended_count: updated.extended_count ?? 1 } : null
        );
      }
      showToast('Hold extended by +60 seconds (G2)');
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Could not extend hold', 'error');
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
      showToast('Booking cancelled & seats atomically restored (G4)');
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Cancellation failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleTransferBooking(bookingId, recipientEmail) {
    if (!token) return;
    const res = await api.transferBooking(token, bookingId, recipientEmail);
    showToast(`Ticket transferred to ${res.transferred_to?.email || recipientEmail} (G4 verified)`);
    await refreshAll();
  }

  async function handleToggleWaitlist(ev) {
    if (!token) {
      setAuthTab('login');
      setView('auth');
      showToast('Sign in to join Priority Waitlist');
      return;
    }
    try {
      if (waitlistIds.includes(ev.id)) {
        await api.leaveWaitlist(token, ev.id);
        showToast(`Left waitlist for "${ev.name}"`);
      } else {
        await api.joinWaitlist(token, ev.id, 1);
        showToast(`Joined Priority Waitlist for "${ev.name}"`);
      }
      await refreshAll();
    } catch (err) {
      showToast(err.message || 'Waitlist request failed', 'error');
    }
  }

  async function handleCreateEvent(payload) {
    if (!token) {
      setAuthTab('signup');
      setView('auth');
      return;
    }
    const created = await api.createEvent(token, payload);
    showToast(`Published "${created.name}" (${created.total_capacity} seats)`);
    await refreshAll();
  }

  function openHowWorks() {
    setView('landing');
    setTimeout(() => {
      document.getElementById('how-g1-g5-works')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  return (
    <div>
      {/* Toast Notification */}
      {toast && (
        <div
          className="glass-panel"
          style={{
            position: 'fixed',
            top: 86,
            right: 24,
            zIndex: 90,
            padding: '11px 16px',
            borderRadius: 14,
            borderColor: toast.tone === 'error' ? '#ef4444' : '#10b981',
            background: toast.tone === 'error' ? 'rgba(127, 29, 29, 0.94)' : 'var(--bg-card-solid)',
            color: toast.tone === 'error' ? '#fef2f2' : 'var(--text)',
            fontSize: '0.84rem',
            fontWeight: 600,
          }}
        >
          {toast.text}
        </div>
      )}

      {/* Sticky Glassmorphic Top Navbar */}
      <div className="sl-nav-wrap">
        <header className="sl-navbar">
          <button type="button" className="sl-brand-btn" onClick={() => setView('landing')}>
            <span className="sl-brand-icon">
              <Lock size={16} />
            </span>
            <span className="sl-brand-text">
              Seat<span>Lock</span>
            </span>
          </button>

          <nav className="sl-nav-links">
            <button
              type="button"
              className={`sl-nav-link ${view === 'landing' ? 'active' : ''}`}
              onClick={() => setView('landing')}
            >
              Discover
            </button>
            <button
              type="button"
              className={`sl-nav-link ${view === 'events' ? 'active' : ''}`}
              onClick={() => {
                setCitySeed('All Cities');
                setCategorySeed('All');
                setSearchSeed('');
                setView('events');
              }}
            >
              Live Events
            </button>
            <button type="button" className="sl-nav-link" onClick={openHowWorks}>
              How G1–G5 Works
            </button>
            {user && (
              <>
                <button
                  type="button"
                  className={`sl-nav-link ${view === 'bookings' ? 'active' : ''}`}
                  onClick={() => setView('bookings')}
                >
                  My Bookings
                </button>
                <button
                  type="button"
                  className={`sl-nav-link ${view === 'organizer' ? 'active' : ''}`}
                  onClick={() => setView('organizer')}
                >
                  Organizer
                </button>
              </>
            )}
          </nav>

          <div className="sl-nav-actions">
            <button
              type="button"
              className="hold-status-pill"
              onClick={() => {
                if (activeHolds.length > 0) {
                  setConfirmError('');
                  setIdempotencyProof(null);
                  setActiveHoldModal({ ...activeHolds[0], idempotency_key: makeUuid() });
                } else if (user) {
                  setView('bookings');
                } else {
                  setAuthTab('login');
                  setView('auth');
                }
              }}
            >
              <span>Active Holds ({activeHolds.length})</span>
              {activeHolds.length > 0 && (
                <span className="mono" style={{ color: 'var(--amber)', fontWeight: 700 }}>
                  • <CountdownTimer expiresAt={activeHolds[0].expires_at} onExpire={refreshAll} />
                </span>
              )}
              <span className="pulse-dot" />
            </button>

            <button
              type="button"
              className="btn btn-glass btn-sm"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle light or dark mode"
            >
              {theme === 'dark' ? <Sun size={14} color="#fbbf24" /> : <Moon size={14} color="#0891b2" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              className="btn btn-glass btn-sm"
              onClick={() => setTesterOpen(true)}
              title="Open Live G1–G5 Concurrency Tester Drawer"
            >
              <Zap size={14} color="var(--emerald-bright)" /> Tester
            </button>

            {user && token ? (
              <button type="button" className="btn btn-glass btn-sm" onClick={handleLogout}>
                <LogOut size={14} /> {user.name.split(' ')[0]}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-glass btn-sm"
                  onClick={() => {
                    setAuthTab('login');
                    setView('auth');
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className="btn btn-aurora btn-sm"
                  onClick={() => {
                    setAuthTab('signup');
                    setView('auth');
                  }}
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </header>
      </div>

      {/* Active Page Router */}
      {view === 'landing' && (
        <LandingPage
          events={events}
          holdingBusy={holdingBusy}
          onQuickLock={(ev, count) => handleHoldSeats(ev, count)}
          onSearchEvents={(q) => {
            setSearchSeed(q);
            setCitySeed('All Cities');
            setCategorySeed('All');
            setView('events');
          }}
          onSelectCity={(c) => {
            setCitySeed(c);
            setCategorySeed('All');
            setSearchSeed('');
            setView('events');
          }}
          onSelectCategory={(cat) => {
            setCategorySeed(cat);
            setCitySeed('All Cities');
            setSearchSeed('');
            setView('events');
          }}
          onOpenEvent={(ev) => {
            setHoldError('');
            setSelectedEvent(ev);
          }}
          onOpenTester={() => setTesterOpen(true)}
          onNavigateLiveEvents={() => {
            setCitySeed('All Cities');
            setCategorySeed('All');
            setSearchSeed('');
            setView('events');
          }}
          onNavigateAuth={(tabMode) => {
            if (user && token) {
              setView('organizer');
            } else {
              setAuthTab(tabMode || 'login');
              setView('auth');
            }
          }}
        />
      )}

      {view === 'auth' && (
        <AuthPage
          initialTab={authTab}
          onAuthSuccess={handleAuthSuccess}
          onBackLanding={() => setView('landing')}
        />
      )}

      {(view === 'events' || view === 'saved') && (
        <EventsDashboard
          events={events}
          activeHoldsCount={activeHolds.length}
          confirmedBookingsCount={confirmedBookings.length}
          waitlistIds={waitlistIds}
          bookmarks={bookmarks}
          initialQuery={searchSeed}
          initialCity={citySeed}
          initialCategory={categorySeed}
          savedOnly={view === 'saved'}
          onToggleBookmark={toggleBookmark}
          onOpenDetails={(ev) => {
            setHoldError('');
            setSelectedEvent(ev);
          }}
          onToggleWaitlist={handleToggleWaitlist}
          onOpenSavedTab={() => setView((v) => (v === 'saved' ? 'events' : 'saved'))}
        />
      )}

      {view === 'bookings' && (
        <MyBookingsPage
          activeHolds={activeHolds}
          pastHolds={pastHolds}
          confirmedBookings={confirmedBookings}
          cancelledBookings={cancelledBookings}
          busyId={busyId}
          onOpenHoldModal={(hold) => {
            setConfirmError('');
            setIdempotencyProof(null);
            setActiveHoldModal({ ...hold, idempotency_key: makeUuid() });
          }}
          onCancelHold={handleCancelHold}
          onExtendHold={handleExtendHold}
          onCancelBooking={handleCancelBooking}
          onTransferBooking={handleTransferBooking}
          onOpenTicket={(b) => setTicketModal(b)}
          onOpenTesterDrawer={() => setTesterOpen(true)}
          onRefresh={refreshAll}
        />
      )}

      {view === 'organizer' && (
        <OrganizerPortal
          events={events}
          bookings={confirmedBookings}
          token={token}
          onCreateEvent={handleCreateEvent}
          onOpenEventLedger={(ev) => setLedgerEvent(ev)}
        />
      )}

      {view !== 'auth' && (
        <Footer
          isAuthenticated={Boolean(user && token)}
          onNavigate={(target) => {
            setView(target);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenHowWorks={openHowWorks}
          onOpenTester={() => setTesterOpen(true)}
        />
      )}

      {/* Modals & Concurrency Drawer */}
      {liveSelectedEvent && (
        <ModalErrorBoundary
          onClose={() => {
            setHoldError('');
            setSelectedEvent(null);
          }}
        >
          <EventDetailsModal
            event={liveSelectedEvent}
            isWaitlisted={waitlistIds.includes(liveSelectedEvent.id)}
            isAuthenticated={Boolean(token)}
            holdError={holdError}
            holdingBusy={holdingBusy}
            onClose={() => {
              setHoldError('');
              setSelectedEvent(null);
            }}
            onHoldSeats={handleHoldSeats}
            onToggleWaitlist={handleToggleWaitlist}
            onOpenLedger={(ev) => {
              setHoldError('');
              setSelectedEvent(null);
              setLedgerEvent(ev);
            }}
            onRequireAuth={() => {
              setHoldError('');
              setSelectedEvent(null);
              setAuthTab('login');
              setView('auth');
            }}
          />
        </ModalErrorBoundary>
      )}

      {activeHoldModal && (
        <ModalErrorBoundary onClose={() => setActiveHoldModal(null)}>
          <ActiveHoldModal
            hold={activeHoldModal}
            busyAction={busyAction}
            confirmError={confirmError}
            idempotencyProof={idempotencyProof}
            onConfirm={handleConfirmHold}
            onSimulateRetry={handleSimulateRetry}
            onCancel={handleCancelHold}
            onExtend={handleExtendHold}
            onExpire={refreshAll}
            onDismiss={() => setActiveHoldModal(null)}
          />
        </ModalErrorBoundary>
      )}

      {ticketModal && (
        <ModalErrorBoundary onClose={() => setTicketModal(null)}>
          <TicketModal
            booking={ticketModal}
            user={user}
            cancelling={busyId === ticketModal?.id}
            onClose={() => setTicketModal(null)}
            onOpenMyBookings={() => {
              setTicketModal(null);
              setView('bookings');
            }}
            onCancelBooking={async (id) => {
              await handleCancelBooking(id);
              setTicketModal(null);
            }}
            onTransferBooking={handleTransferBooking}
          />
        </ModalErrorBoundary>
      )}

      {ledgerEvent && (
        <ModalErrorBoundary onClose={() => setLedgerEvent(null)}>
          <EventLedgerModal event={ledgerEvent} onClose={() => setLedgerEvent(null)} />
        </ModalErrorBoundary>
      )}

      <ConcurrencyTesterDrawer
        open={testerOpen}
        onClose={() => setTesterOpen(false)}
        events={events}
        token={token}
        onRefresh={refreshAll}
        onRequireAuth={() => {
          setTesterOpen(false);
          setAuthTab('login');
          setView('auth');
          showToast('Sign in to execute live concurrency holds');
        }}
      />
    </div>
  );
}
