import { useMemo, useState } from 'react';
import AuditoriumHall from './AuditoriumHall';

const CITIES = ['All Cities', 'Hyderabad', 'Bengaluru', 'Mumbai', 'Pune', 'Delhi'];
const CATEGORIES = ['All Categories', 'Concerts', 'Workshops', 'College Events', 'Festivals', 'Sports'];

export default function DiscoverPage({
  mode = 'discover',
  events = [],
  savedEventIds = [],
  waitlist = [],
  token,
  onToggleSave,
  onOpenDetails,
  onHoldSeats,
  onNavigate,
  onRequireAuth,
  onClaimWaitlist,
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [cityInput, setCityInput] = useState('');
  const [selectedCity, setSelectedCity] = useState('All Cities');
  const [dateFilter, setDateFilter] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState('date');

  const savedSet = useMemo(() => new Set(savedEventIds), [savedEventIds]);

  const readyWaitlist = useMemo(
    () => waitlist.filter((w) => w.available_seats >= w.desired_seats),
    [waitlist]
  );

  const featuredEvent = useMemo(() => {
    if (events.length === 0) return null;
    return events.find((e) => e.available_seats > 0) || events[0];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cInput = cityInput.trim().toLowerCase();

    const list = events.filter((ev) => {
      const cat = ev.category || 'Concerts';
      const venue = (ev.venue || 'Main Auditorium').toLowerCase();
      if (categoryFilter !== 'All Categories' && cat !== categoryFilter) return false;
      if (selectedCity !== 'All Cities' && !venue.includes(selectedCity.toLowerCase()) && !ev.name.toLowerCase().includes(selectedCity.toLowerCase())) {
        return false;
      }
      if (cInput && !venue.includes(cInput) && !ev.name.toLowerCase().includes(cInput)) {
        return false;
      }
      if (dateFilter) {
        const evDay = new Date(ev.event_date || ev.created_at).toISOString().slice(0, 10);
        if (evDay !== dateFilter) return false;
      }
      if (availableOnly && ev.available_seats === 0) return false;
      if (q) {
        const hay = `${ev.name} ${ev.venue || ''} ${ev.organizer_name || ''} ${cat} ${ev.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'seats') {
      return [...list].sort((a, b) => b.available_seats - a.available_seats);
    }
    return [...list].sort(
      (a, b) => new Date(a.event_date || a.created_at) - new Date(b.event_date || b.created_at)
    );
  }, [events, search, categoryFilter, cityInput, selectedCity, dateFilter, availableOnly, sortBy]);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    onNavigate('events');
  };

  return (
    <div className="page-container">
      {mode === 'discover' && (
        <section className="hero-split">
          <div>
            <div className="hero-eyebrow">
              <span>&#9679;</span>
              <span>SEATLOCK ENGINE &bull; REAL-TIME BOOKING ENGINE</span>
            </div>
            <h1 className="hero-title">
              Find Your Moment.
              <br />
              Reserve Your
              <br />
              <em>Experience.</em>
            </h1>
            <p className="hero-desc">
              Discover extraordinary concerts, summits, and workshops by city. Lock seats
              for 120 seconds, confirm idempotently, and never face overselling.
            </p>

            <form className="hero-search-bar" onSubmit={handleHeroSearch}>
              <span style={{ color: 'var(--pink)' }}>&#128205;</span>
              <input
                type="search"
                placeholder="Search city (e.g. Hyderabad, Bengaluru) or event..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button type="submit" className="btn btn-pink">
                Find Events
              </button>
            </form>

            <div className="city-chips-row">
              <span>Popular cities:</span>
              {CITIES.slice(1).map((city) => (
                <button
                  key={city}
                  type="button"
                  className={`city-chip ${selectedCity === city ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedCity((prev) => (prev === city ? 'All Cities' : city));
                  }}
                >
                  {city}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-white"
                onClick={() => onNavigate('events')}
              >
                Explore All Events &rarr;
              </button>
              <button
                type="button"
                className="btn btn-dark"
                onClick={() => (token ? onNavigate('host') : onRequireAuth())}
              >
                Host an Event
              </button>
            </div>
          </div>

          <AuditoriumHall
            event={featuredEvent}
            onHoldSeats={token ? onHoldSeats : () => onRequireAuth()}
            onClosePreview={() => onNavigate('events')}
          />
        </section>
      )}

      {mode === 'events' && (
        <>
          <div style={{ marginBottom: '1.25rem' }}>
            <h1 className="serif" style={{ margin: '0 0 0.4rem', fontSize: '2.1rem' }}>
              Explore Live Events
            </h1>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Search any city or category. Availability updates in real time via{' '}
              <code>capacity - active_holds - confirmed_bookings</code>.
            </p>
          </div>

          <div className="filter-panel">
            <div className="filter-grid">
              <input
                type="search"
                placeholder="Search title, organizer, or city..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="City or venue (e.g. Hyderabad)"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
              />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
            </div>

            <div className="city-chips-row" style={{ margin: '0 0 0.9rem' }}>
              <span>Cities:</span>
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

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                />
                <span>Show available seats only</span>
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {filteredEvents.length} event(s)
                </span>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                  <option value="date">Sort by Date</option>
                  <option value="seats">Sort by Open Seats</option>
                </select>
              </div>
            </div>
          </div>
        </>
      )}

      {readyWaitlist.length > 0 && (
        <div
          className="dark-panel"
          style={{
            marginBottom: '1.5rem',
            borderColor: 'var(--green)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div>
            <strong style={{ color: '#34d399' }}>Waitlist Seats Opened!</strong>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {readyWaitlist.map((w) => `${w.event_name} (${w.available_seats} open)`).join(' • ')}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {readyWaitlist.map((w) => (
              <button
                key={w.id}
                type="button"
                className="btn btn-success"
                onClick={() => onClaimWaitlist(w)}
              >
                Claim {w.desired_seats} Seat(s)
              </button>
            ))}
          </div>
        </div>
      )}

      <section>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
          }}
        >
          <h2 className="serif" style={{ margin: 0, fontSize: '1.45rem' }}>
            Upcoming Live Events
          </h2>
          {mode === 'discover' && (
            <button
              type="button"
              className="top-nav-link active"
              onClick={() => onNavigate('events')}
            >
              Explore all &rarr;
            </button>
          )}
        </div>

        {filteredEvents.length === 0 ? (
          <div className="dark-panel" style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
            <p style={{ color: 'var(--text-muted)', margin: '0 0 1rem' }}>
              No live events match your filter right now.
            </p>
            <button
              type="button"
              className="btn btn-pink"
              onClick={() => {
                setSearch('');
                setCategoryFilter('All Categories');
                setSelectedCity('All Cities');
                setCityInput('');
                setDateFilter('');
                setAvailableOnly(false);
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="events-grid">
            {filteredEvents.map((ev, idx) => {
              const cat = ev.category || 'Concerts';
              const reserved = (ev.confirmed_bookings || 0) + (ev.active_holds || 0);
              const reservedPct =
                ev.total_capacity > 0 ? Math.round((reserved / ev.total_capacity) * 100) : 0;
              const confirmedPct =
                ev.total_capacity > 0
                  ? ((ev.confirmed_bookings || 0) / ev.total_capacity) * 100
                  : 0;
              const heldPct =
                ev.total_capacity > 0 ? ((ev.active_holds || 0) / ev.total_capacity) * 100 : 0;
              const isSaved = savedSet.has(ev.id);
              const dateObj = new Date(ev.event_date || ev.created_at);
              const dateText = `${dateObj.toISOString().slice(0, 10)} • ${dateObj.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              })}`;

              return (
                <article key={ev.id} className="seatura-card">
                  <div className={`seatura-card-media media-theme-${idx % 5}`}>
                    <div className="media-top">
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <span className="media-pill">{cat}</span>
                        <span className="media-pill">{ev.total_capacity} seats</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className={`heart-btn ${isSaved ? 'saved' : ''}`}
                          onClick={() => onToggleSave(ev.id)}
                          title={isSaved ? 'Remove favorite' : 'Save event'}
                        >
                          {isSaved ? '\u2665' : '\u2661'}
                        </button>
                        <span
                          className={`badge ${
                            ev.available_seats > 0 ? 'badge-published' : 'badge-soldout'
                          }`}
                        >
                          {ev.available_seats > 0 ? 'Published' : 'Sold Out'}
                        </span>
                      </div>
                    </div>

                    <div className="media-bottom">
                      <span>&#128197; {dateText}</span>
                      <span>
                        {ev.available_seats} / {ev.total_capacity} open
                      </span>
                    </div>
                  </div>

                  <div className="seatura-card-body">
                    <h3 className="seatura-card-title">{ev.name}</h3>
                    <div className="seatura-venue">
                      <span style={{ color: 'var(--pink)' }}>&#128205;</span>
                      <span>{ev.venue || 'Main Auditorium'}</span>
                    </div>

                    <div className="res-bar-wrap">
                      <div className="res-bar-labels">
                        <span>
                          Confirmed: {ev.confirmed_bookings} &bull; Held: {ev.active_holds}
                        </span>
                        <span>{reservedPct}% reserved</span>
                      </div>
                      <div className="res-track">
                        <div className="res-fill-pink" style={{ width: `${confirmedPct}%` }} />
                        <div className="res-fill-amber" style={{ width: `${heldPct}%` }} />
                      </div>
                    </div>

                    <div className="seatura-card-footer">
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        By {ev.organizer_name || 'SeatLock Curated'}
                      </span>
                      <button
                        type="button"
                        className="btn btn-white"
                        style={{ padding: '0.42rem 0.9rem', fontSize: '0.78rem' }}
                        onClick={() => onOpenDetails(ev)}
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

      {mode === 'discover' && (
        <>
          <section id="how-it-works" style={{ marginTop: '3.5rem' }}>
            <h2 className="serif" style={{ fontSize: '1.65rem', marginBottom: '1rem' }}>
              How SeatLock Guarantees Zero Oversell
            </h2>
            <div className="mini-cards-3">
              <div className="dark-panel">
                <span className="badge badge-pink" style={{ marginBottom: '0.6rem' }}>
                  G1 &bull; Atomic Locks
                </span>
                <h3 className="serif" style={{ margin: '0 0 0.4rem' }}>
                  120-Second PostgreSQL Holds
                </h3>
                <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                  Every hold executes an atomic conditional <code>UPDATE</code> inside a DB
                  transaction. Under concurrent bursts, excess requests fail cleanly with{' '}
                  <code>409 Conflict</code>.
                </p>
              </div>
              <div className="dark-panel">
                <span className="badge badge-active" style={{ marginBottom: '0.6rem' }}>
                  G2 &bull; Self-Healing
                </span>
                <h3 className="serif" style={{ margin: '0 0 0.4rem' }}>
                  Automatic Expiry Sweeper
                </h3>
                <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                  Unconfirmed holds expire automatically via <code>FOR UPDATE SKIP LOCKED</code>{' '}
                  in both a 5-second background sweeper and lazy read checks.
                </p>
              </div>
              <div className="dark-panel">
                <span className="badge badge-published" style={{ marginBottom: '0.6rem' }}>
                  G3-G5 &bull; Verified
                </span>
                <h3 className="serif" style={{ margin: '0 0 0.4rem' }}>
                  Idempotent Passbook
                </h3>
                <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                  Double-clicks reuse one UUID <code>idempotency_key</code>, ownership is
                  locked server-side (<code>403</code>), and capacity reconciles to the exact
                  seat.
                </p>
              </div>
            </div>
          </section>

          <section id="about-section" style={{ marginTop: '2.5rem' }}>
            <div className="dark-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 className="serif" style={{ margin: '0 0 0.3rem', fontSize: '1.3rem' }}>
                  Ready to inspect live concurrency in action?
                </h3>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Open the Attendee Hub Dashboard or run 20-request race simulations in the
                  Concurrency Lab.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-pink"
                onClick={() => (token ? onNavigate('dashboard') : onRequireAuth())}
              >
                {token ? 'Open Attendee Hub →' : 'Sign In to Start →'}
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
