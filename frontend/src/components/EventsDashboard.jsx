import { useMemo, useState } from 'react';
import { api } from '../api';
import SeatMapModal from './SeatMapModal';
import EventLedgerModal from './EventLedgerModal';

export default function EventsDashboard({
  events,
  loading,
  token,
  sseConnected,
  waitlist = [],
  onRefresh,
  onHoldCreated,
  onJoinWaitlist,
  onLeaveWaitlist,
  onClaimWaitlist,
  notify,
}) {
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState('10');
  const [creating, setCreating] = useState(false);
  const [seatCounts, setSeatCounts] = useState({});
  const [holdingEventId, setHoldingEventId] = useState(null);
  const [waitlistBusyId, setWaitlistBusyId] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [seatMapEvent, setSeatMapEvent] = useState(null);
  const [ledgerEvent, setLedgerEvent] = useState(null);

  const totals = useMemo(() => {
    return events.reduce(
      (acc, ev) => {
        acc.available += ev.available_seats;
        acc.holds += ev.active_holds;
        acc.confirmed += ev.confirmed_bookings;
        return acc;
      },
      { available: 0, holds: 0, confirmed: 0 }
    );
  }, [events]);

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
    const list = events.filter((ev) => {
      if (q && !ev.name.toLowerCase().includes(q)) return false;
      if (statusFilter === 'available' && ev.available_seats === 0) return false;
      if (statusFilter === 'soldout' && ev.available_seats > 0) return false;
      return true;
    });

    if (sortBy === 'most-available') {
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
  }, [events, search, statusFilter, sortBy]);

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    const totalCapacity = Number(capacity);
    if (!Number.isInteger(totalCapacity) || totalCapacity <= 0) {
      notify('error', 'Total capacity must be a positive whole number.');
      return;
    }

    setCreating(true);
    try {
      const created = await api.createEvent(token, {
        name: name.trim(),
        total_capacity: totalCapacity,
      });
      setName('');
      setCapacity('10');
      notify('success', `Event "${created.name}" created with ${created.total_capacity} seats.`);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleHoldSeats = async (event, overrideCount) => {
    const maxSeats = Math.max(1, event.available_seats);
    const chosen = Math.min(
      Number(overrideCount ?? seatCounts[event.id] ?? 1),
      maxSeats
    );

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
        await onJoinWaitlist(event.id, Number(seatCounts[event.id] || 1));
      }
    } finally {
      setWaitlistBusyId(null);
    }
  };

  return (
    <div className="stack">
      <div className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-label">Total Events</div>
          <div className="kpi-value">{events.length}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Seats Available</div>
          <div className="kpi-value">{totals.available}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Holds</div>
          <div className="kpi-value">{totals.holds}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Confirmed Seats</div>
          <div className="kpi-value">{totals.confirmed}</div>
        </div>
      </div>

      {readyWaitlistItems.length > 0 && (
        <div className="waitlist-alert">
          <div>
            <strong>Waitlist Alert: Seats Opened!</strong>
            <div style={{ fontSize: '0.88rem', marginTop: '0.2rem' }}>
              {readyWaitlistItems.map((item) => (
                <span key={item.id} style={{ marginRight: '0.9rem' }}>
                  <strong>{item.event_name}</strong> ({item.available_seats} available for your{' '}
                  {item.desired_seats}-seat request)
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

      <div className="card">
        <div className="section-header" style={{ marginBottom: '0.85rem' }}>
          <h2>Create New Event</h2>
        </div>
        <form className="create-event-form" onSubmit={handleCreateEvent}>
          <div className="form-group">
            <label htmlFor="event-name">Event Name</label>
            <input
              id="event-name"
              type="text"
              placeholder="e.g. Distributed Systems Summit 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="event-capacity">Total Capacity</label>
            <input
              id="event-capacity"
              type="number"
              min="1"
              step="1"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? 'Creating...' : 'Create Event'}
          </button>
        </form>
      </div>

      <div>
        <div className="section-header">
          <h2>Live Events</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span className="live-indicator">
              <span className="live-dot" />
              {sseConnected ? 'Real-Time SSE + 5s Sync' : 'Polling every 5s'}
            </span>
            <button type="button" className="btn btn-secondary" onClick={onRefresh}>
              Refresh
            </button>
          </div>
        </div>

        <div className="toolbar">
          <div className="toolbar-left">
            <input
              className="search-input"
              type="search"
              placeholder="Search events by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="filter-pills">
              {[
                { key: 'all', label: 'All' },
                { key: 'available', label: 'Available' },
                { key: 'soldout', label: 'Sold Out' },
              ].map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  className={`filter-pill ${statusFilter === pill.key ? 'active' : ''}`}
                  onClick={() => setStatusFilter(pill.key)}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          <select
            aria-label="Sort events"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="newest">Sort: Newest</option>
            <option value="most-available">Sort: Most Available</option>
            <option value="occupancy">Sort: Highest Occupancy</option>
          </select>
        </div>

        {loading && events.length === 0 ? (
          <div className="empty-state">Loading events...</div>
        ) : filteredEvents.length === 0 ? (
          <div className="empty-state">
            {events.length === 0
              ? 'No events yet. Create the first event above to start holding and booking seats.'
              : 'No events match your search or filter.'}
          </div>
        ) : (
          <div className="events-grid">
            {filteredEvents.map((ev) => {
              const confirmedPct = (ev.confirmed_bookings / ev.total_capacity) * 100;
              const heldPct = (ev.active_holds / ev.total_capacity) * 100;
              const maxSelectable = Math.min(ev.available_seats, 20);
              const currentSelection = Math.min(
                Number(seatCounts[ev.id] || 1),
                Math.max(1, maxSelectable)
              );

              const miniCap = Math.min(ev.total_capacity, 36);
              const miniConfirmed = Math.round((ev.confirmed_bookings / ev.total_capacity) * miniCap);
              const miniHeld = Math.round((ev.active_holds / ev.total_capacity) * miniCap);
              const reconciled =
                ev.total_capacity ===
                ev.available_seats + ev.active_holds + ev.confirmed_bookings;
              const waitlistEntry = waitlistByEventId[ev.id];

              return (
                <div
                  key={ev.id}
                  className="card event-card"
                  style={{
                    borderTopColor: ev.available_seats > 0 ? '#6366f1' : '#f43f5e',
                  }}
                >
                  <div className="event-title-row">
                    <h3>{ev.name}</h3>
                    <span
                      className={`badge ${
                        ev.available_seats > 0 ? 'badge-available' : 'badge-soldout'
                      }`}
                    >
                      {ev.available_seats > 0
                        ? `${ev.available_seats} Left`
                        : 'Sold Out'}
                    </span>
                  </div>

                  <div className="progress-track" title="Green: Confirmed, Amber: Active Holds">
                    <div
                      className="progress-confirmed"
                      style={{ width: `${confirmedPct}%` }}
                    />
                    <div className="progress-held" style={{ width: `${heldPct}%` }} />
                  </div>

                  <div className="metrics-grid">
                    <div className="metric-box">
                      <div className="metric-val">{ev.total_capacity}</div>
                      <div className="metric-label">Capacity</div>
                    </div>
                    <div className="metric-box">
                      <div className="metric-val" style={{ color: 'var(--primary)' }}>
                        {ev.available_seats}
                      </div>
                      <div className="metric-label">Available</div>
                    </div>
                    <div className="metric-box">
                      <div className="metric-val" style={{ color: 'var(--warning)' }}>
                        {ev.active_holds}
                      </div>
                      <div className="metric-label">Holds</div>
                    </div>
                    <div className="metric-box">
                      <div className="metric-val" style={{ color: 'var(--success)' }}>
                        {ev.confirmed_bookings}
                      </div>
                      <div className="metric-label">Confirmed</div>
                    </div>
                  </div>

                  <div className="mini-seat-strip" title="Visual seat allocation preview">
                    {Array.from({ length: miniCap }, (_, idx) => {
                      let cls = 'available';
                      if (idx < miniConfirmed) cls = 'confirmed';
                      else if (idx < miniConfirmed + miniHeld) cls = 'held';
                      return <span key={idx} className={`mini-seat ${cls}`} />;
                    })}
                  </div>

                  <div className="reconcile-pill">
                    <span>
                      Book check: {ev.available_seats} + {ev.active_holds} + {ev.confirmed_bookings} ={' '}
                      {ev.total_capacity}
                    </span>
                    <span style={{ color: reconciled ? 'var(--success)' : 'var(--danger)', fontWeight: 700 }}>
                      {reconciled ? 'Exact' : 'Mismatch'}
                    </span>
                  </div>

                  <div className="hold-controls">
                    {ev.available_seats > 0 ? (
                      <>
                        <select
                          aria-label={`Seat count for ${ev.name}`}
                          value={currentSelection}
                          onChange={(e) =>
                            setSeatCounts((prev) => ({
                              ...prev,
                              [ev.id]: Number(e.target.value),
                            }))
                          }
                        >
                          {Array.from({ length: Math.max(1, maxSelectable) }, (_, idx) => (
                            <option key={idx + 1} value={idx + 1}>
                              {idx + 1} {idx + 1 === 1 ? 'seat' : 'seats'}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setLedgerEvent(ev)}
                        >
                          Audit
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setSeatMapEvent(ev)}
                        >
                          Seat Map
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={holdingEventId === ev.id}
                          onClick={() => handleHoldSeats(ev)}
                        >
                          {holdingEventId === ev.id ? 'Holding...' : 'Hold Seats'}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setLedgerEvent(ev)}
                        >
                          Audit
                        </button>
                        <button
                          type="button"
                          className={`btn ${waitlistEntry ? 'btn-danger-outline' : 'btn-primary'}`}
                          disabled={waitlistBusyId === ev.id}
                          onClick={() => handleWaitlistToggle(ev)}
                        >
                          {waitlistBusyId === ev.id
                            ? 'Updating...'
                            : waitlistEntry
                              ? 'Leave Waitlist'
                              : 'Join Waitlist'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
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
    </div>
  );
}
