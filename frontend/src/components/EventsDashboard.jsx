import { useMemo, useState } from 'react';
import { api } from '../api';
import SeatMapModal from './SeatMapModal';
import EventLedgerModal from './EventLedgerModal';
import EventDetailsModal from './EventDetailsModal';

const CATEGORIES = ['All', 'Saved', 'Concerts', 'Workshops', 'College Events', 'Festivals', 'Sports'];

const SAMPLE_BY_CATEGORY = {
  Concerts: {
    name: 'Oceanic Acoustics Live Concert',
    venue: 'Skyline Amphitheatre, Bengaluru',
    total_capacity: 40,
    description: 'Live acoustic & synthwave showcase backed by atomic row-locked seat holds.',
  },
  Workshops: {
    name: 'PostgreSQL Concurrency & Locks Workshop',
    venue: 'TechHub Auditorium, Hyderabad',
    total_capacity: 25,
    description: 'Hands-on engineering workshop covering FOR UPDATE SKIP LOCKED and idempotency.',
  },
  'College Events': {
    name: 'Annual Campus Tech & Cultural Fest',
    venue: 'Main Quadrangle, Engineering Campus',
    total_capacity: 80,
    description: 'Flagship college hackathon, robotics showcase, and evening cultural night.',
  },
  Festivals: {
    name: 'Coastal Lantern & Food Festival',
    venue: 'Marina Promenade, Chennai',
    total_capacity: 60,
    description: 'Evening music stages, artisan booths, and culinary pop-ups with timed passes.',
  },
  Sports: {
    name: 'Floodlit Premier Cricket & Futsal Cup',
    venue: 'National Sports Arena, Court A',
    total_capacity: 50,
    description: 'Knockout championship finals with instant digital QR passbook admission.',
  },
};

function getCardArtClass(category = 'Concerts', index = 0) {
  const c = String(category).toLowerCase();
  if (c.includes('workshop')) return 'cat-workshops';
  if (c.includes('festival')) return 'cat-festivals';
  if (c.includes('college')) return 'cat-college';
  if (c.includes('sport')) return 'cat-sports';
  return `cat-concerts-${index % 5}`;
}

function CategoryArtwork({ category, variant = 0 }) {
  const c = String(category).toLowerCase();

  if (c.includes('workshop')) {
    return (
      <svg className="event-art-svg" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="40" cy="95" r="46" fill="rgba(255,255,255,0.08)" />
        <rect x="205" y="18" width="94" height="58" rx="8" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
        <line x1="220" y1="36" x2="275" y2="36" stroke="rgba(255,255,255,0.4)" strokeWidth="3" strokeLinecap="round" />
        <line x1="220" y1="48" x2="260" y2="48" stroke="rgba(255,255,255,0.3)" strokeWidth="3" strokeLinecap="round" />
        <line x1="220" y1="60" x2="245" y2="60" stroke="rgba(255,255,255,0.25)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (c.includes('festival')) {
    return (
      <svg className="event-art-svg" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="240" cy="40" r="32" fill="rgba(255,255,255,0.12)" />
        <circle cx="275" cy="70" r="42" fill="rgba(255,255,255,0.1)" />
        <circle cx="210" cy="82" r="24" fill="rgba(255,255,255,0.09)" />
        <circle cx="80" cy="25" r="28" fill="rgba(255,255,255,0.08)" />
      </svg>
    );
  }
  if (c.includes('college')) {
    return (
      <svg className="event-art-svg" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="290" cy="30" r="50" fill="rgba(255,255,255,0.1)" />
        <polygon points="180,35 215,52 180,69 145,52" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="2" />
        <circle cx="55" cy="90" r="38" fill="rgba(255,255,255,0.07)" />
      </svg>
    );
  }
  if (c.includes('sport')) {
    return (
      <svg className="event-art-svg" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="265" cy="60" r="44" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
        <path d="M0 95 Q120 40 240 88 T360 60" fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="2.5" />
      </svg>
    );
  }

  // 5 distinct Concert artwork designs so adjacent cards look unique
  const v = variant % 5;
  if (v === 0) {
    // Stage spotlight beams + ticket arch
    return (
      <svg className="event-art-svg" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
        <polygon points="85,0 155,120 15,120" fill="rgba(255,255,255,0.09)" />
        <polygon points="265,0 345,120 185,120" fill="rgba(255,255,255,0.08)" />
        <circle cx="180" cy="64" r="24" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
        <circle cx="180" cy="64" r="9" fill="rgba(255,255,255,0.38)" />
      </svg>
    );
  }
  if (v === 1) {
    // Concentric vinyl record rings + acoustic arc
    return (
      <svg className="event-art-svg" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="270" cy="65" r="52" fill="rgba(255,255,255,0.08)" />
        <circle cx="270" cy="65" r="36" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
        <circle cx="270" cy="65" r="20" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
        <circle cx="270" cy="65" r="6" fill="rgba(255,255,255,0.65)" />
        <circle cx="70" cy="95" r="30" fill="rgba(255,255,255,0.07)" />
      </svg>
    );
  }
  if (v === 2) {
    // Soundstage prism & geometric ribbons
    return (
      <svg className="event-art-svg" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
        <polygon points="150,24 210,24 236,92 124,92" fill="rgba(255,255,255,0.09)" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
        <line x1="0" y1="35" x2="360" y2="95" stroke="rgba(255,255,255,0.16)" strokeWidth="2" />
        <line x1="0" y1="95" x2="360" y2="30" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
      </svg>
    );
  }
  if (v === 3) {
    // Festive stage lights / bokeh + rhythmic dots
    return (
      <svg className="event-art-svg" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="110" cy="48" r="34" fill="rgba(255,255,255,0.11)" />
        <circle cx="195" cy="74" r="44" fill="rgba(255,255,255,0.09)" />
        <circle cx="285" cy="42" r="28" fill="rgba(255,255,255,0.12)" />
        <circle cx="155" cy="36" r="6" fill="rgba(255,255,255,0.45)" />
        <circle cx="235" cy="88" r="5" fill="rgba(255,255,255,0.4)" />
      </svg>
    );
  }
  // v === 4: Architectural stage arches & stereo spectrum
  return (
    <svg className="event-art-svg" viewBox="0 0 360 120" preserveAspectRatio="none" aria-hidden="true">
      <path d="M40 120 A140 90 0 0 1 320 120" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
      <path d="M85 120 A95 62 0 0 1 275 120" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2" />
      <rect x="148" y="64" width="6" height="22" rx="3" fill="rgba(255,255,255,0.45)" />
      <rect x="162" y="50" width="6" height="36" rx="3" fill="rgba(255,255,255,0.6)" />
      <rect x="176" y="42" width="6" height="44" rx="3" fill="rgba(255,255,255,0.72)" />
      <rect x="190" y="54" width="6" height="32" rx="3" fill="rgba(255,255,255,0.58)" />
      <rect x="204" y="68" width="6" height="18" rx="3" fill="rgba(255,255,255,0.42)" />
    </svg>
  );
}

export default function EventsDashboard({
  mode = 'home',
  events,
  loading,
  token,
  sseConnected,
  waitlist = [],
  savedEventIds = [],
  activeCategory = 'All',
  onSelectCategory,
  onToggleSave,
  onRefresh,
  onOpenCreate,
  onHoldCreated,
  onJoinWaitlist,
  onLeaveWaitlist,
  onClaimWaitlist,
  notify,
}) {
  const [seatCounts, setSeatCounts] = useState({});
  const [holdingEventId, setHoldingEventId] = useState(null);
  const [waitlistBusyId, setWaitlistBusyId] = useState(null);
  const [creatingSample, setCreatingSample] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [seatMapEvent, setSeatMapEvent] = useState(null);
  const [ledgerEvent, setLedgerEvent] = useState(null);
  const [detailsEvent, setDetailsEvent] = useState(null);

  const totals = useMemo(() => {
    return events.reduce(
      (acc, ev) => {
        acc.capacity += ev.total_capacity;
        acc.available += ev.available_seats;
        acc.holds += ev.active_holds;
        acc.confirmed += ev.confirmed_bookings;
        return acc;
      },
      { capacity: 0, available: 0, holds: 0, confirmed: 0 }
    );
  }, [events]);

  const openPct =
    totals.capacity > 0 ? Math.round((totals.available / totals.capacity) * 100) : 0;

  const savedSet = useMemo(() => new Set(savedEventIds), [savedEventIds]);

  const categoryCounts = useMemo(() => {
    const counts = {
      All: events.length,
      Saved: events.filter((e) => savedSet.has(e.id)).length,
      Concerts: 0,
      Workshops: 0,
      'College Events': 0,
      Festivals: 0,
      Sports: 0,
    };
    for (const ev of events) {
      const cat = ev.category || 'Concerts';
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [events, savedSet]);

  const waitlistByEventId = useMemo(() => {
    const map = {};
    for (const item of waitlist) {
      map[item.event_id] = item;
    }
    return map;
  }, [waitlist]);

  const readyWaitlistItems = useMemo(
    () => waitlist.filter((w) => w.available_seats >= w.desired_seats),
    [waitlist]
  );

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      const cat = ev.category || 'Concerts';
      if (activeCategory === 'Saved' && !savedSet.has(ev.id)) return false;
      if (activeCategory !== 'All' && activeCategory !== 'Saved' && cat !== activeCategory) {
        return false;
      }
      if (statusFilter === 'available' && ev.available_seats === 0) return false;
      if (statusFilter === 'soldout' && ev.available_seats > 0) return false;
      if (q) {
        const hay = `${ev.name} ${ev.venue || ''} ${ev.description || ''} ${cat}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, search, activeCategory, statusFilter, savedSet]);

  const getSeatCount = (ev) => {
    const maxSeats = Math.max(1, ev.available_seats);
    return Math.min(Math.max(1, Number(seatCounts[ev.id] || 1)), maxSeats);
  };

  const adjustSeatCount = (ev, delta) => {
    const maxSeats = Math.max(1, ev.available_seats);
    const next = Math.min(maxSeats, Math.max(1, getSeatCount(ev) + delta));
    setSeatCounts((prev) => ({ ...prev, [ev.id]: next }));
  };

  const handleHoldSeats = async (event, overrideCount) => {
    const chosen = overrideCount ?? getSeatCount(event);
    setHoldingEventId(event.id);
    try {
      const hold = await api.createHold(token, {
        event_id: event.id,
        seats_count: chosen,
      });
      notify(
        'success',
        `Held ${hold.seats_count} seat(s) for "${event.name}". Confirm within 2 minutes.`
      );
      onHoldCreated(hold, event.name);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
      await onRefresh();
    } finally {
      setHoldingEventId(null);
    }
  };

  const handleWaitlistToggle = async (event) => {
    const entry = waitlistByEventId[event.id];
    setWaitlistBusyId(event.id);
    try {
      if (entry) {
        await onLeaveWaitlist(event.id);
      } else {
        await onJoinWaitlist(event.id, 1);
      }
    } finally {
      setWaitlistBusyId(null);
    }
  };

  const handleCreateSampleForCategory = async (category) => {
    const tpl = SAMPLE_BY_CATEGORY[category] || SAMPLE_BY_CATEGORY.Concerts;
    setCreatingSample(true);
    try {
      const created = await api.createEvent(token, {
        ...tpl,
        category,
        event_date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      });
      notify('success', `Published "${created.name}" under ${category}!`);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setCreatingSample(false);
    }
  };

  const formatPillLabel = (cat) => {
    if (cat === 'All') return `All (${categoryCounts.All})`;
    if (cat === 'Saved') return `Saved (${categoryCounts.Saved})`;
    return `${cat} (${categoryCounts[cat] || 0})`;
  };

  return (
    <div className="stack">
      {mode === 'home' && (
        <>
          <section className="hero-banner">
            <div className="hero-pill">
              SEATLOCK &bull; ATOMIC POSTGRESQL TICKETING ENGINE
            </div>
            <div className="hero-top-row">
              <div>
                <h1>Lock Your Seat. Never Oversell.</h1>
                <p>
                  Reserve concert, workshop, campus fest, festival, and stadium seats with
                  PostgreSQL row-level locks, live 2-minute holds, and idempotent checkout.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-coral" onClick={onOpenCreate}>
                  + Host an Event
                </button>
                <button type="button" className="btn btn-secondary" onClick={onRefresh}>
                  Refresh Live Counts
                </button>
              </div>
            </div>

            <div className="hero-search-row">
              <input
                className="hero-search-input"
                type="search"
                placeholder="Search events, venues, or topics..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="hero-categories">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`hero-cat-pill ${activeCategory === cat ? 'active' : ''}`}
                  onClick={() => onSelectCategory(cat)}
                >
                  {formatPillLabel(cat)}
                </button>
              ))}
            </div>
          </section>

          <div className="kpi-strip">
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Total Events</div>
                <div className="kpi-value">{events.length}</div>
                <div className="kpi-sub">{totals.capacity} total seats listed</div>
              </div>
              <div className="kpi-icon-box" style={{ background: '#ccfbf1', color: '#0f766e' }}>
                &#127915;
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Available Seats</div>
                <div className="kpi-value">{totals.available}</div>
                <div className="kpi-sub">{openPct}% open capacity</div>
              </div>
              <div className="kpi-icon-box" style={{ background: '#d1fae5', color: '#059669' }}>
                &#128737;
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Active Holds</div>
                <div className="kpi-value">{totals.holds}</div>
                <div className="kpi-sub">Short-lived TTL reservations</div>
              </div>
              <div className="kpi-icon-box" style={{ background: '#fef3c7', color: '#d97706' }}>
                &#9201;
              </div>
            </div>
            <div className="kpi-card">
              <div>
                <div className="kpi-label">Confirmed Bookings</div>
                <div className="kpi-value">{totals.confirmed}</div>
                <div className="kpi-sub">Idempotent confirmed seats</div>
              </div>
              <div className="kpi-icon-box" style={{ background: '#ffedd5', color: '#ea580c' }}>
                &#128101;
              </div>
            </div>
          </div>
        </>
      )}

      {mode === 'explore' && (
        <div className="card" style={{ padding: '1rem 1.2rem' }}>
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <input
              type="search"
              placeholder="Search events, venues, or topics..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ minWidth: '240px', flex: 1 }}
            />
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cap-chip ${activeCategory === cat ? 'active' : ''}`}
                  onClick={() => onSelectCategory(cat)}
                >
                  {formatPillLabel(cat)}
                </button>
              ))}
            </div>
            <select
              aria-label="Filter status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="available">Available Only</option>
              <option value="soldout">Sold Out</option>
            </select>
          </div>
        </div>
      )}

      {readyWaitlistItems.length > 0 && (
        <div className="waitlist-alert">
          <div>
            <strong>Waitlist Alert: Seats Opened!</strong>
            <div style={{ fontSize: '0.86rem', marginTop: '0.2rem' }}>
              {readyWaitlistItems.map((item) => (
                <span key={item.id} style={{ marginRight: '0.9rem' }}>
                  <strong>{item.event_name}</strong> ({item.available_seats} left)
                </span>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {readyWaitlistItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="btn btn-success"
                onClick={() => onClaimWaitlist(item)}
              >
                Claim {item.desired_seats} Seat(s)
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="section-header">
          <h2>
            {mode === 'home'
              ? `${activeCategory === 'All' ? 'Upcoming Events' : activeCategory} (${filteredEvents.length})`
              : `Explore Events (${filteredEvents.length})`}
          </h2>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            {sseConnected ? 'Real-time SSE + 5s sync active' : 'Live inventory syncs every 5 seconds'}
          </span>
        </div>

        {loading && events.length === 0 ? (
          <div className="card empty-state">Loading events...</div>
        ) : filteredEvents.length === 0 ? (
          <div className="card empty-state">
            {events.length === 0 ? (
              'No events published yet. Click "+ Host an Event" to create the first one!'
            ) : activeCategory === 'Saved' && savedEventIds.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                <span>
                  You have no saved events yet. Click the <strong>&#9825;</strong> heart icon on any
                  event card to bookmark it here.
                </span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onSelectCategory('All')}
                >
                  Browse All Events
                </button>
              </div>
            ) : activeCategory !== 'All' && activeCategory !== 'Saved' ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                <span>
                  No <strong>{activeCategory}</strong> events yet. Create one right now or browse all
                  categories.
                </span>
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={creatingSample}
                    onClick={() => handleCreateSampleForCategory(activeCategory)}
                  >
                    {creatingSample
                      ? 'Creating...'
                      : `+ Add Sample ${activeCategory} Event`}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onSelectCategory('All')}
                  >
                    Show All Events
                  </button>
                </div>
              </div>
            ) : (
              'No events match your current search or category filter.'
            )}
          </div>
        ) : (
          <div className="events-grid">
            {filteredEvents.map((ev, idx) => {
              const cat = ev.category || 'Concerts';
              const artClass = getCardArtClass(cat, idx);
              const openRatio = Math.round((ev.available_seats / ev.total_capacity) * 100);
              const openWidth = (ev.available_seats / ev.total_capacity) * 100;
              const heldWidth = (ev.active_holds / ev.total_capacity) * 100;
              const count = getSeatCount(ev);
              const waitlistEntry = waitlistByEventId[ev.id];
              const isSaved = savedSet.has(ev.id);
              const eventDateStr = ev.event_date
                ? new Date(ev.event_date).toLocaleString([], {
                    month: 'numeric',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })
                : new Date(ev.created_at).toLocaleString();

              return (
                <article key={ev.id} className="event-card">
                  <div className={`event-art ${artClass}`}>
                    <CategoryArtwork category={cat} variant={idx} />
                    <span className="event-cat-badge">{cat}</span>
                    <div className="event-art-right">
                      <button
                        type="button"
                        className={`fav-btn ${isSaved ? 'saved' : ''}`}
                        onClick={() => onToggleSave(ev.id)}
                        title={isSaved ? 'Remove from Saved' : 'Bookmark Event'}
                        aria-label={isSaved ? 'Remove bookmark' : 'Bookmark event'}
                      >
                        {isSaved ? '\u2665' : '\u2661'}
                      </button>
                      <span
                        className={`event-status-badge ${
                          ev.available_seats > 0 ? 'available' : 'soldout'
                        }`}
                      >
                        {ev.available_seats > 0 ? 'Available' : 'Sold Out'}
                      </span>
                    </div>
                  </div>

                  <div className="event-card-body">
                    <button
                      type="button"
                      className="event-title-btn"
                      onClick={() => setDetailsEvent(ev)}
                      title="Click for full event details & calendar invite"
                    >
                      {ev.name}
                    </button>

                    <div className="event-meta-line">
                      <span>&#128197;</span>
                      <span>{eventDateStr}</span>
                    </div>
                    <div className="event-meta-line">
                      <span>&#128205;</span>
                      <span>
                        {ev.venue || 'Main Auditorium'} &bull; Organized by{' '}
                        {ev.organizer_name || 'Organizer'}
                      </span>
                    </div>
                    {ev.description && <p className="event-desc">{ev.description}</p>}

                    <div className="seat-box">
                      <div className="seat-box-header">
                        <span>
                          {ev.available_seats} of {ev.total_capacity} seats left
                        </span>
                        <span style={{ color: 'var(--success)' }}>{openRatio}% open</span>
                      </div>
                      <div className="progress-track">
                        <div className="progress-open" style={{ width: `${openWidth}%` }} />
                        <div className="progress-held" style={{ width: `${heldWidth}%` }} />
                      </div>
                      <div className="metrics-grid">
                        <div>
                          <div className="metric-val">{ev.total_capacity}</div>
                          <div className="metric-label">Capacity</div>
                        </div>
                        <div>
                          <div className="metric-val">{ev.available_seats}</div>
                          <div className="metric-label">Available</div>
                        </div>
                        <div>
                          <div className="metric-val">{ev.active_holds}</div>
                          <div className="metric-label">Held</div>
                        </div>
                        <div>
                          <div className="metric-val">{ev.confirmed_bookings}</div>
                          <div className="metric-label">Booked</div>
                        </div>
                      </div>
                    </div>

                    <div className="card-actions-row">
                      {ev.available_seats > 0 ? (
                        <>
                          <div className="stepper">
                            <button
                              type="button"
                              aria-label="Decrease seats"
                              disabled={count <= 1}
                              onClick={() => adjustSeatCount(ev, -1)}
                            >
                              &minus;
                            </button>
                            <span>{count}</span>
                            <button
                              type="button"
                              aria-label="Increase seats"
                              disabled={count >= ev.available_seats}
                              onClick={() => adjustSeatCount(ev, 1)}
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ flex: 1, fontSize: '0.8rem', padding: '0.52rem 0.6rem' }}
                            disabled={holdingEventId === ev.id}
                            onClick={() => handleHoldSeats(ev)}
                          >
                            {holdingEventId === ev.id
                              ? 'Holding...'
                              : `Hold ${count} ${count === 1 ? 'Seat' : 'Seats'}`}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ fontSize: '0.76rem', padding: '0.52rem 0.55rem' }}
                            onClick={() => setSeatMapEvent(ev)}
                            title="Interactive visual seat map"
                          >
                            Map
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ fontSize: '0.76rem', padding: '0.52rem 0.58rem' }}
                            onClick={() => setLedgerEvent(ev)}
                            title="Verify exact G5 reconciliation & audit ledger"
                          >
                            Reconcile
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={`btn ${waitlistEntry ? 'btn-danger-outline' : 'btn-primary'}`}
                            style={{ flex: 1 }}
                            disabled={waitlistBusyId === ev.id}
                            onClick={() => handleWaitlistToggle(ev)}
                          >
                            {waitlistBusyId === ev.id
                              ? 'Updating...'
                              : waitlistEntry
                                ? 'Leave Waitlist'
                                : 'Join Waitlist'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => setDetailsEvent(ev)}
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => setLedgerEvent(ev)}
                          >
                            Reconcile
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {seatMapEvent && (
        <SeatMapModal
          event={events.find((e) => e.id === seatMapEvent.id) || seatMapEvent}
          onHoldSeats={(ev, count) => handleHoldSeats(ev, count)}
          onClose={() => setSeatMapEvent(null)}
        />
      )}

      {ledgerEvent && (
        <EventLedgerModal
          event={ledgerEvent}
          onClose={() => setLedgerEvent(null)}
        />
      )}

      {detailsEvent && (
        <EventDetailsModal
          event={events.find((e) => e.id === detailsEvent.id) || detailsEvent}
          isSaved={savedSet.has(detailsEvent.id)}
          onToggleSave={() => onToggleSave(detailsEvent.id)}
          onOpenSeatMap={(ev) => setSeatMapEvent(ev)}
          onOpenLedger={(ev) => setLedgerEvent(ev)}
          onClose={() => setDetailsEvent(null)}
          notify={notify}
        />
      )}
    </div>
  );
}
