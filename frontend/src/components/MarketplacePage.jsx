import { useMemo, useState } from 'react';
import TicketStudio from './TicketStudio';

const CATEGORIES = ['All', 'Saved', 'Concerts', 'Workshops', 'College Events', 'Festivals', 'Sports'];

function getAccentClass(category = 'Concerts') {
  const c = String(category).toLowerCase();
  if (c.includes('workshop')) return 'accent-workshops';
  if (c.includes('college')) return 'accent-college';
  if (c.includes('festival')) return 'accent-festivals';
  if (c.includes('sport')) return 'accent-sports';
  return 'accent-concerts';
}

function toIcsDate(dateInput) {
  const d = new Date(dateInput || Date.now());
  return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

export default function MarketplacePage({
  events = [],
  savedEventIds = [],
  waitlist = [],
  token,
  searchInputRef,
  onToggleSave,
  onHoldSeats,
  onJoinWaitlist,
  onLeaveWaitlist,
  onClaimWaitlist,
  onOpenLedger,
  onOpenHost,
  onRequireAuth,
  onRefresh,
  notify,
}) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [selectedId, setSelectedId] = useState(null);
  const [quickSeats, setQuickSeats] = useState(1);
  const [holdingQuick, setHoldingQuick] = useState(false);
  const [showZonePicker, setShowZonePicker] = useState(false);

  const savedSet = useMemo(() => new Set(savedEventIds), [savedEventIds]);

  const totals = useMemo(() => {
    return events.reduce(
      (acc, ev) => {
        acc.cap += ev.total_capacity;
        acc.open += ev.available_seats;
        acc.held += ev.active_holds;
        acc.booked += ev.confirmed_bookings;
        return acc;
      },
      { cap: 0, open: 0, held: 0, booked: 0 }
    );
  }, [events]);

  const readyWaitlist = useMemo(
    () => waitlist.filter((w) => w.available_seats >= w.desired_seats),
    [waitlist]
  );

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = events.filter((ev) => {
      const cat = ev.category || 'Concerts';
      if (activeCategory === 'Saved' && !savedSet.has(ev.id)) return false;
      if (activeCategory !== 'All' && activeCategory !== 'Saved' && cat !== activeCategory) {
        return false;
      }
      if (availableOnly && ev.available_seats === 0) return false;
      if (q) {
        const hay = `${ev.name} ${ev.venue || ''} ${ev.organizer_name || ''} ${cat} ${ev.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'most-open') {
      return [...list].sort((a, b) => b.available_seats - a.available_seats);
    }
    if (sortBy === 'occupancy') {
      return [...list].sort(
        (a, b) =>
          (b.confirmed_bookings + b.active_holds) / b.total_capacity -
          (a.confirmed_bookings + a.active_holds) / a.total_capacity
      );
    }
    return list;
  }, [events, search, activeCategory, availableOnly, sortBy, savedSet]);

  const selectedEvent = useMemo(
    () => filteredEvents.find((e) => e.id === selectedId) || filteredEvents[0] || events[0] || null,
    [filteredEvents, events, selectedId]
  );

  const handleSurprisePick = () => {
    const best = [...events]
      .filter((e) => e.available_seats > 0)
      .sort((a, b) => b.available_seats - a.available_seats)[0];
    if (!best) {
      notify('info', 'All events are currently sold out — join a waitlist!');
      return;
    }
    setActiveCategory('All');
    setSearch('');
    setSelectedId(best.id);
    setQuickSeats(1);
    notify('info', `Highlighted "${best.name}" (${best.available_seats} seats open)!`);
  };

  const handleQuickHold = async () => {
    if (!selectedEvent) return;
    if (!token) {
      onRequireAuth();
      return;
    }
    setHoldingQuick(true);
    try {
      const qty = Math.min(Math.max(1, quickSeats), Math.max(1, selectedEvent.available_seats));
      await onHoldSeats(selectedEvent, qty);
    } finally {
      setHoldingQuick(false);
    }
  };

  const handleDownloadIcs = (ev) => {
    const startDate = ev.event_date || ev.created_at;
    const endDate = new Date(new Date(startDate).getTime() + 2 * 60 * 60 * 1000);
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//SeatLock//Event Ticketing//EN',
      'BEGIN:VEVENT',
      `UID:${ev.id}@seatlock`,
      `DTSTAMP:${toIcsDate(new Date())}`,
      `DTSTART:${toIcsDate(startDate)}`,
      `DTEND:${toIcsDate(endDate)}`,
      `SUMMARY:${String(ev.name || '').replace(/[\r\n,;]/g, ' ')}`,
      `LOCATION:${String(ev.venue || 'Main Auditorium').replace(/[\r\n,;]/g, ' ')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${ev.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'event'}.ics`;
    link.click();
    URL.revokeObjectURL(url);
    notify('success', 'Calendar (.ics) invite downloaded!');
  };

  const handleShareEvent = async (ev) => {
    const summary = `${ev.name} @ ${ev.venue || 'Main Auditorium'} — ${ev.available_seats}/${ev.total_capacity} seats open on SeatLock`;
    try {
      await navigator.clipboard.writeText(summary);
      notify('success', 'Event details copied to share!');
    } catch {
      notify('info', summary);
    }
  };

  const bookedPctAll = totals.cap > 0 ? (totals.booked / totals.cap) * 100 : 0;
  const heldPctAll = totals.cap > 0 ? (totals.held / totals.cap) * 100 : 0;
  const selectedWaitlist = selectedEvent
    ? waitlist.find((w) => w.event_id === selectedEvent.id)
    : null;

  return (
    <div>
      {/* Bento Top Overview */}
      <section className="bento-top">
        <div className="bento-card bento-hero">
          <div>
            <span className="tag-pill tag-cobalt" style={{ marginBottom: '0.65rem' }}>
              Arctic Bento Marketplace &bull; PostgreSQL Row Locks
            </span>
            <h1 style={{ margin: '0 0 0.45rem', fontSize: '1.9rem' }}>
              Atomic Seat Reservations at Scale
            </h1>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.55 }}>
              Select any event card to inspect zones, lock seats for 120s, verify G5 book
              reconciliation, or export calendar invites.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            <input
              ref={searchInputRef}
              type="search"
              placeholder='Search events, venues, or topics... (Press "/" to focus)'
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ flex: 1, minWidth: '220px' }}
            />
            <button type="button" className="btn btn-cobalt" onClick={onOpenHost}>
              + Host Event
            </button>
            <button type="button" className="btn btn-outline" onClick={handleSurprisePick}>
              Best Available
            </button>
          </div>

          <div className="filter-chips">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip-btn ${activeCategory === cat ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat === 'Saved' ? `Saved (${savedEventIds.length})` : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="bento-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.9rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.92rem' }}>Live Inventory Gauge</strong>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '0.32rem 0.68rem', fontSize: '0.74rem' }}
              onClick={onRefresh}
            >
              Sync Now
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem' }}>
            <div style={{ background: 'var(--surface-alt)', padding: '0.7rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>OPEN SEATS</div>
              <div className="display-font" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--emerald)' }}>
                {totals.open}
              </div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '0.7rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>ACTIVE HOLDS</div>
              <div className="display-font" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--amber)' }}>
                {totals.held}
              </div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '0.7rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>CONFIRMED</div>
              <div className="display-font" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--cobalt)' }}>
                {totals.booked}
              </div>
            </div>
            <div style={{ background: 'var(--surface-alt)', padding: '0.7rem', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>TOTAL EVENTS</div>
              <div className="display-font" style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {events.length}
              </div>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: '0.3rem' }}>
              <span>Global Seat Utilization</span>
              <span>{totals.cap} total capacity</span>
            </div>
            <div className="occ-track">
              <div className="occ-booked" style={{ width: `${bookedPctAll}%` }} />
              <div className="occ-held" style={{ width: `${heldPctAll}%` }} />
            </div>
          </div>
        </div>
      </section>

      {readyWaitlist.length > 0 && (
        <div
          className="bento-card"
          style={{
            marginBottom: '1.15rem',
            borderColor: 'var(--emerald)',
            background: 'var(--emerald-soft)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <strong style={{ color: 'var(--emerald)' }}>Waitlist Seats Opened!</strong>
            <div style={{ fontSize: '0.84rem' }}>
              {readyWaitlist.map((w) => `${w.event_name} (${w.available_seats} open)`).join(' • ')}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {readyWaitlist.map((w) => (
              <button
                key={w.id}
                type="button"
                className="btn btn-emerald"
                onClick={() => onClaimWaitlist(w)}
              >
                Claim {w.desired_seats} Seat(s)
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Marketplace Split: Event List + Sticky Quick-Reserve Studio */}
      <div className="market-split">
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem', marginBottom: '0.85rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>
              {activeCategory === 'All' ? 'All Events' : activeCategory} ({filteredEvents.length})
            </h2>
            <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                />
                <span>Open only</span>
              </label>
              <select
                aria-label="Sort events"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{ padding: '0.38rem 0.65rem', fontSize: '0.8rem' }}
              >
                <option value="newest">Newest</option>
                <option value="most-open">Most Open Seats</option>
                <option value="occupancy">Highest Demand</option>
              </select>
            </div>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="bento-card" style={{ textAlign: 'center', padding: '2rem 1rem' }}>
              <p style={{ margin: '0 0 0.85rem', color: 'var(--text-muted)' }}>
                No events found for this filter.
              </p>
              <button
                type="button"
                className="btn btn-cobalt"
                onClick={() => {
                  setActiveCategory('All');
                  setSearch('');
                  setAvailableOnly(false);
                }}
              >
                Show All Events
              </button>
            </div>
          ) : (
            <div className="cards-grid">
              {filteredEvents.map((ev) => {
                const cat = ev.category || 'Concerts';
                const isSelected = selectedEvent?.id === ev.id;
                const isSaved = savedSet.has(ev.id);
                const bookedPct = (ev.confirmed_bookings / ev.total_capacity) * 100;
                const heldPct = (ev.active_holds / ev.total_capacity) * 100;

                return (
                  <article
                    key={ev.id}
                    className={`ev-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      setSelectedId(ev.id);
                      setQuickSeats(1);
                    }}
                  >
                    <div className={`ev-accent-bar ${getAccentClass(cat)}`} />

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <span className="tag-pill tag-cobalt">{cat}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSave(ev.id);
                          }}
                          title={isSaved ? 'Remove bookmark' : 'Bookmark event'}
                        >
                          {isSaved ? '\u2605' : '\u2606'}
                        </button>
                        <span
                          className={`tag-pill ${
                            ev.available_seats > 0 ? 'tag-emerald' : 'tag-danger'
                          }`}
                        >
                          {ev.available_seats > 0 ? `${ev.available_seats} Open` : 'Sold Out'}
                        </span>
                      </div>
                    </div>

                    <h3 style={{ margin: 0, fontSize: '1.06rem' }}>{ev.name}</h3>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {ev.venue || 'Main Auditorium'} &bull;{' '}
                      {new Date(ev.event_date || ev.created_at).toLocaleDateString()}
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', marginBottom: '0.3rem', color: 'var(--text-muted)' }}>
                        <span>Booked {ev.confirmed_bookings} &bull; Held {ev.active_holds}</span>
                        <span>Cap {ev.total_capacity}</span>
                      </div>
                      <div className="occ-track">
                        <div className="occ-booked" style={{ width: `${bookedPct}%` }} />
                        <div className="occ-held" style={{ width: `${heldPct}%` }} />
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '0.25rem' }}>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        By {ev.organizer_name || 'Organizer'}
                      </span>
                      <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--cobalt)' }}>
                        {isSelected ? 'Inspecting →' : 'Select →'}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Right Quick-Reserve Studio */}
        <aside className="inspector-sticky">
          {!selectedEvent ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem 0.5rem' }}>
              Select an event card to inspect seats and reserve instantly.
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                <div>
                  <span className="tag-pill tag-cobalt">Quick-Reserve Studio</span>
                  <h3 style={{ margin: '0.45rem 0 0.2rem', fontSize: '1.2rem' }}>
                    {selectedEvent.name}
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {selectedEvent.venue || 'Main Auditorium'} &bull;{' '}
                    {new Date(selectedEvent.event_date || selectedEvent.created_at).toLocaleString()}
                  </div>
                </div>
              </div>

              {selectedEvent.description && (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  {selectedEvent.description}
                </p>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.45rem', textAlign: 'center' }}>
                <div style={{ background: 'var(--surface-alt)', padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <strong>{selectedEvent.total_capacity}</strong>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Cap</div>
                </div>
                <div style={{ background: 'var(--emerald-soft)', padding: '0.5rem', borderRadius: '8px' }}>
                  <strong style={{ color: 'var(--emerald)' }}>{selectedEvent.available_seats}</strong>
                  <div style={{ fontSize: '0.65rem', color: 'var(--emerald)' }}>Open</div>
                </div>
                <div style={{ background: 'var(--amber-soft)', padding: '0.5rem', borderRadius: '8px' }}>
                  <strong style={{ color: 'var(--amber)' }}>{selectedEvent.active_holds}</strong>
                  <div style={{ fontSize: '0.65rem', color: 'var(--amber)' }}>Held</div>
                </div>
                <div style={{ background: 'var(--cobalt-soft)', padding: '0.5rem', borderRadius: '8px' }}>
                  <strong style={{ color: 'var(--cobalt)' }}>{selectedEvent.confirmed_bookings}</strong>
                  <div style={{ fontSize: '0.65rem', color: 'var(--cobalt)' }}>Booked</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button
                  type="button"
                  className={`chip-btn ${!showZonePicker ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setShowZonePicker(false)}
                >
                  Quick Hold
                </button>
                <button
                  type="button"
                  className={`chip-btn ${showZonePicker ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setShowZonePicker(true)}
                >
                  Pick by Seat Zone
                </button>
              </div>

              {showZonePicker ? (
                <TicketStudio
                  events={[selectedEvent]}
                  selectedEventId={selectedEvent.id}
                  onSelectEventId={() => {}}
                  onHoldSeats={token ? onHoldSeats : () => onRequireAuth()}
                  compact
                />
              ) : selectedEvent.available_seats > 0 ? (
                <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center' }}>
                  <select
                    aria-label="Seat count"
                    value={Math.min(quickSeats, selectedEvent.available_seats)}
                    onChange={(e) => setQuickSeats(Number(e.target.value))}
                    style={{ width: '105px' }}
                  >
                    {Array.from({ length: Math.min(selectedEvent.available_seats, 20) }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1} {i + 1 === 1 ? 'Seat' : 'Seats'}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-cobalt"
                    style={{ flex: 1 }}
                    disabled={holdingQuick}
                    onClick={handleQuickHold}
                  >
                    {holdingQuick ? 'Locking...' : `Lock ${quickSeats} Seat(s) (120s)`}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className={`btn btn-full ${selectedWaitlist ? 'btn-danger-soft' : 'btn-cobalt'}`}
                  onClick={() => {
                    if (!token) {
                      onRequireAuth();
                      return;
                    }
                    selectedWaitlist
                      ? onLeaveWaitlist(selectedEvent.id)
                      : onJoinWaitlist(selectedEvent.id, 1);
                  }}
                >
                  {selectedWaitlist ? 'Leave Waitlist' : 'Sold Out — Join Waitlist'}
                </button>
              )}

              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ flex: 1, fontSize: '0.76rem', padding: '0.42rem' }}
                  onClick={() => onOpenLedger(selectedEvent)}
                >
                  G5 Audit
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ flex: 1, fontSize: '0.76rem', padding: '0.42rem' }}
                  onClick={() => handleDownloadIcs(selectedEvent)}
                >
                  .ics Calendar
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ flex: 1, fontSize: '0.76rem', padding: '0.42rem' }}
                  onClick={() => handleShareEvent(selectedEvent)}
                >
                  Copy Info
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
