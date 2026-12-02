import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Heart,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  Zap,
} from './Icons';
import AuditoriumHall from './AuditoriumHall';

const CITIES = ['All Cities', 'Bengaluru', 'Delhi', 'Hyderabad', 'Mumbai', 'Pune'];
const CATEGORIES = ['All Categories', 'Music', 'Technology', 'Arts & Design', 'Comedy', 'Sports', 'General'];

const CATEGORY_THEMES = {
  Music:
    'radial-gradient(circle at 20% 20%, rgba(16,185,129,0.55), transparent 55%), radial-gradient(circle at 80% 30%, rgba(14,165,233,0.5), transparent 50%), linear-gradient(135deg, #071b2e 0%, #0f3d3e 55%, #1e1b4b 100%)',
  Technology:
    'radial-gradient(circle at 25% 25%, rgba(14,165,233,0.55), transparent 55%), radial-gradient(circle at 80% 70%, rgba(16,185,129,0.45), transparent 55%), linear-gradient(135deg, #091326 0%, #102a43 60%, #0b3b3c 100%)',
  'Arts & Design':
    'radial-gradient(circle at 30% 20%, rgba(245,158,11,0.55), transparent 55%), radial-gradient(circle at 80% 60%, rgba(16,185,129,0.45), transparent 50%), linear-gradient(135deg, #1f172a 0%, #1e293b 55%, #064e3b 100%)',
  Comedy:
    'radial-gradient(circle at 20% 30%, rgba(245,158,11,0.55), transparent 55%), radial-gradient(circle at 75% 25%, rgba(234,88,12,0.45), transparent 50%), linear-gradient(135deg, #1c1917 0%, #3b1d0a 55%, #1e293b 100%)',
  Sports:
    'radial-gradient(circle at 20% 25%, rgba(16,185,129,0.6), transparent 50%), radial-gradient(circle at 80% 30%, rgba(245,158,11,0.4), transparent 50%), linear-gradient(135deg, #06281e 0%, #0f172a 70%, #0c4a6e 100%)',
  General:
    'radial-gradient(circle at 25% 20%, rgba(16,185,129,0.5), transparent 55%), radial-gradient(circle at 80% 70%, rgba(14,165,233,0.4), transparent 50%), linear-gradient(135deg, #0f172a 0%, #132a3e 100%)',
};

function formatPrice(price) {
  const num = Number(price || 0);
  return num > 0 ? `₹${num.toLocaleString('en-IN')}` : 'Free';
}

function formatDateBadge(dateStr) {
  if (!dateStr) return 'Upcoming Live';
  return dateStr.replace('T', ' • ');
}

export default function DiscoverPage({
  events,
  bookmarks = [],
  onToggleBookmark,
  onSelectEvent,
  onQuickHold,
  onNavigateAuth,
  onNavigateHost,
  activeSection = 'discover',
  holdingBusy = false,
}) {
  const [heroSearch, setHeroSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState('All Cities');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [venueQuery, setVenueQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState('date');

  const featuredEvent = useMemo(() => {
    if (!events.length) {
      return {
        name: 'Hyderabad Indie Symphony Night',
        venue: 'Shilpakala Vedika, Hyderabad',
        total_capacity: 120,
        available_seats: 112,
        active_holds: 2,
        confirmed_bookings: 6,
        ticket_price: 799,
      };
    }
    return events[0];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = (heroSearch || '').trim().toLowerCase();
    const vq = venueQuery.trim().toLowerCase();

    const list = events.filter((ev) => {
      const hay = `${ev.name || ''} ${ev.venue || ''} ${ev.organizer_name || ''} ${ev.category || ''}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (selectedCity !== 'All Cities' && !(ev.venue || '').toLowerCase().includes(selectedCity.toLowerCase())) {
        return false;
      }
      if (selectedCategory !== 'All Categories' && (ev.category || 'General') !== selectedCategory) {
        return false;
      }
      if (vq && !(ev.venue || '').toLowerCase().includes(vq)) return false;
      if (dateFilter && !(ev.event_date || '').includes(dateFilter)) return false;
      if (availableOnly && Number(ev.available_seats || 0) <= 0) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return Number(a.ticket_price || 0) - Number(b.ticket_price || 0);
      if (sortBy === 'price-desc') return Number(b.ticket_price || 0) - Number(a.ticket_price || 0);
      if (sortBy === 'availability') return Number(b.available_seats || 0) - Number(a.available_seats || 0);
      return String(a.event_date || '').localeCompare(String(b.event_date || ''));
    });
  }, [events, heroSearch, selectedCity, selectedCategory, venueQuery, dateFilter, availableOnly, sortBy]);

  function scrollToEvents() {
    const el = document.getElementById('explore-events-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="sl-container">
      {/* Split Hero (only emphasized on Discover mode or top of Landing) */}
      {activeSection !== 'events-only' && (
        <section className="hero-split">
          <div>
            <div className="hero-eyebrow">
              <Sparkles size={13} />
              REAL-TIME TICKETING • ATOMIC 120S SEAT LOCKS
            </div>

            <h1 className="hero-title">
              Find Your Moment.
              <br />
              Reserve Your
              <br />
              <span className="hero-accent">Experience.</span>
            </h1>

            <p className="hero-subtitle">
              Discover live concerts, tech summits, comedy nights, and workshops by city. Lock exact seats for 120 seconds, pay via UPI or Card idempotently, and never face overselling.
            </p>

            <form
              className="hero-search-bar"
              onSubmit={(e) => {
                e.preventDefault();
                scrollToEvents();
              }}
            >
              <Search size={18} color="var(--emerald-bright)" />
              <input
                type="text"
                placeholder="Search city (e.g. Hyderabad, Bengaluru) or event..."
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
              />
              <button type="submit" className="btn btn-emerald btn-sm">
                <Search size={14} /> Find Events
              </button>
            </form>

            <div className="hero-cities">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                Popular cities:
              </span>
              {CITIES.filter((c) => c !== 'All Cities').map((city) => (
                <button
                  key={city}
                  type="button"
                  className={`city-chip ${selectedCity === city ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedCity((prev) => (prev === city ? 'All Cities' : city));
                    scrollToEvents();
                  }}
                >
                  {city}
                </button>
              ))}
            </div>

            <div className="hero-cta-row">
              <button type="button" className="btn btn-white" onClick={scrollToEvents}>
                Explore All Events <ArrowRight size={16} />
              </button>
              <button type="button" className="btn btn-dark" onClick={onNavigateHost}>
                <Plus size={16} /> Host an Event
              </button>
              <button type="button" className="btn btn-ghost" onClick={onNavigateAuth}>
                Sign In / Continue with Google
              </button>
            </div>
          </div>

          {/* Right Live 3D Auditorium Preview */}
          <AuditoriumHall
            event={featuredEvent}
            onHoldSeats={(ev, count) => onQuickHold(ev, count)}
            holdingBusy={holdingBusy}
          />
        </section>
      )}

      {/* Explore Filter & Upcoming Live Events */}
      <section id="explore-events-section" style={{ marginTop: 18 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <h2 className="serif-display" style={{ margin: '0 0 6px', fontSize: '1.9rem' }}>
              Upcoming Live Events
            </h2>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              Real-time PostgreSQL availability via <span className="mono">capacity - activeHolds - confirmedSeats</span>.
            </p>
          </div>
          <span className="badge-pill badge-published">
            {filteredEvents.length} Live Event{filteredEvents.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Filter Bar */}
        <div className="filter-panel">
          <div className="filter-top-row">
            <input
              className="sl-input"
              type="text"
              placeholder="Search title, organizer, or city..."
              value={heroSearch}
              onChange={(e) => setHeroSearch(e.target.value)}
            />
            <select
              className="sl-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              className="sl-input"
              type="text"
              placeholder="City or venue (e.g. Hyderabad)"
              value={venueQuery}
              onChange={(e) => setVenueQuery(e.target.value)}
            />
            <input
              className="sl-input"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                Cities:
              </span>
              {CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  className={`city-chip ${selectedCity === city ? 'active' : ''}`}
                  onClick={() => setSelectedCity(city)}
                >
                  {city}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: '0.82rem',
                  color: 'var(--text-soft)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                />
                Show available seats only
              </label>

              <select
                className="sl-select"
                style={{ width: 'auto', padding: '7px 12px', fontSize: '0.8rem' }}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="date">Sort by Date</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="availability">Most Seats Open</option>
              </select>
            </div>
          </div>
        </div>

        {/* Events Grid */}
        {filteredEvents.length === 0 ? (
          <div className="dark-panel" style={{ textAlign: 'center', padding: 48 }}>
            <Ticket size={36} color="var(--emerald-bright)" style={{ marginBottom: 12 }} />
            <h3 style={{ margin: '0 0 8px' }}>No matching events found</h3>
            <p style={{ margin: '0 0 18px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Clear filters or create a brand-new live ticketed event right now.
            </p>
            <button
              type="button"
              className="btn btn-emerald"
              onClick={() => {
                setHeroSearch('');
                setSelectedCity('All Cities');
                setSelectedCategory('All Categories');
                setVenueQuery('');
                setDateFilter('');
                setAvailableOnly(false);
              }}
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="events-grid">
            {filteredEvents.map((ev) => {
              const capacity = Number(ev.total_capacity || 0);
              const available = Number(ev.available_seats || 0);
              const held = Number(ev.active_holds || 0);
              const confirmed = Number(ev.confirmed_bookings || 0);
              const reservedPct = capacity > 0 ? Math.min(100, Math.round(((held + confirmed) / capacity) * 100)) : 0;
              const isSaved = bookmarks.includes(ev.id);
              const cat = ev.category || 'General';
              const bannerBg = CATEGORY_THEMES[cat] || CATEGORY_THEMES.General;

              return (
                <article key={ev.id} className="event-card">
                  <div className="event-banner" style={{ backgroundImage: bannerBg }}>
                    <div className="event-banner-overlay" />
                    <div className="event-banner-top">
                      <div style={{ display: 'flex', gap: 6 }}>
                        <span className="event-pill">{cat}</span>
                        <span className="event-pill" style={{ color: '#fbbf24' }}>
                          {formatPrice(ev.ticket_price)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className={`heart-btn ${isSaved ? 'saved' : ''}`}
                          onClick={() => onToggleBookmark(ev.id)}
                          title={isSaved ? 'Remove bookmark' : 'Save event'}
                        >
                          <Heart size={15} fill={isSaved ? 'currentColor' : 'none'} />
                        </button>
                        <span
                          className={`badge-pill ${available > 0 ? 'badge-published' : 'badge-danger'}`}
                          style={{ fontSize: '0.68rem', padding: '4px 9px' }}
                        >
                          {available > 0 ? 'Published' : 'Sold Out'}
                        </span>
                      </div>
                    </div>

                    <div className="event-banner-bottom">
                      <span style={{ fontSize: '0.76rem', color: '#e2e8f0', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Calendar size={13} color="var(--emerald-bright)" />
                        {formatDateBadge(ev.event_date)}
                      </span>
                      <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f8fafc' }}>
                        {available} / {capacity} open
                      </span>
                    </div>
                  </div>

                  <div className="event-card-body">
                    <h3 className="event-card-title">{ev.name}</h3>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '0.82rem',
                        color: 'var(--emerald-bright)',
                      }}
                    >
                      <MapPin size={14} />
                      <span>{ev.venue || 'Main Auditorium Arena'}</span>
                    </div>

                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.76rem',
                          color: 'var(--text-muted)',
                          marginBottom: 6,
                        }}
                      >
                        <span>
                          Confirmed: {confirmed} • Held: {held}
                        </span>
                        <span className="mono">{reservedPct}% reserved</span>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${reservedPct}%` }} />
                      </div>
                    </div>

                    <div
                      style={{
                        marginTop: 'auto',
                        paddingTop: 10,
                        borderTop: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        By {ev.organizer_name || 'SeatLock Curated'}
                      </span>
                      <button
                        type="button"
                        className="btn btn-white btn-sm"
                        onClick={() => onSelectEvent(ev)}
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* How It Works (G1-G5 Engine Guarantees) */}
      <section id="how-it-works-section" style={{ marginTop: 64 }}>
        <div className="dark-panel" style={{ padding: 28 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 20 }}>
            <div>
              <span className="badge-pill badge-sky" style={{ marginBottom: 8 }}>
                <ShieldCheck size={13} /> PRODUCTION ENGINE ARCHITECTURE
              </span>
              <h2 className="serif-display" style={{ margin: 0, fontSize: '1.8rem' }}>
                How SeatLock Guarantees Zero Overselling
              </h2>
            </div>
            <button type="button" className="btn btn-emerald btn-sm" onClick={onNavigateAuth}>
              Launch Attendee Hub
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 14,
            }}
          >
            {[
              {
                code: 'G1 • Row Lock',
                title: 'FOR UPDATE Serialization',
                desc: 'Concurrent buyers locking the last seat are serialized inside PostgreSQL transactions so capacity never drops below zero.',
              },
              {
                code: 'G2 • 120s Hold',
                title: 'Auto-Expiring Locks',
                desc: 'Every seat hold gets a strict 2-minute TTL timer. Abandoned carts auto-release seats every 5 seconds via our sweeper.',
              },
              {
                code: 'G3 • Idempotency',
                title: 'Double-Pay Protection',
                desc: 'UUID idempotency keys guarantee a retried UPI or Card request confirms once and returns the exact same QR booking.',
              },
              {
                code: 'G4 • Refunds',
                title: 'Atomic Cancel & Waitlist',
                desc: 'Cancelling returns seats immediately and triggers FIFO waitlist offers to the next attendee in queue.',
              },
            ].map((item) => (
              <div
                key={item.code}
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                  borderRadius: 16,
                  padding: 16,
                }}
              >
                <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--emerald-bright)', fontWeight: 700, marginBottom: 6 }}>
                  {item.code}
                </div>
                <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 6 }}>{item.title}</div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About / Footer Strip */}
      <section id="about-section" style={{ marginTop: 32 }}>
        <div
          className="dark-panel"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <Zap size={16} color="var(--amber)" />
              <strong>SEATLOCK Ticketing Engine</strong>
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Built with PostgreSQL atomic locks, Server-Sent Events (SSE), QR Pass verification, and Concurrency Stress Testing.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-dark btn-sm" onClick={onNavigateAuth}>
              Sign In / Google SSO
            </button>
            <button type="button" className="btn btn-emerald btn-sm" onClick={onNavigateHost}>
              Host Event
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
