import { useState } from 'react';
import { api } from '../api';

const CATEGORIES = ['Auto-Detect', 'Concerts', 'Workshops', 'College Events', 'Festivals', 'Sports'];
const QUICK_CAPACITIES = [10, 25, 50, 100];

export default function CreateEventPage({ token, onCreated, notify }) {
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [eventDate, setEventDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [category, setCategory] = useState('Auto-Detect');
  const [capacity, setCapacity] = useState(25);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const totalCapacity = Number(capacity);
    if (!Number.isInteger(totalCapacity) || totalCapacity <= 0) {
      notify('error', 'Total seat capacity must be a positive whole number.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        venue: venue.trim() || 'Main Auditorium',
        event_date: eventDate ? new Date(eventDate).toISOString() : undefined,
        total_capacity: totalCapacity,
        description: description.trim(),
      };
      if (category !== 'Auto-Detect') {
        payload.category = category;
      }

      const created = await api.createEvent(token, payload);
      notify('success', `Published "${created.name}" (${created.total_capacity} seats)!`);
      await onCreated();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dark-panel" style={{ maxWidth: '580px', margin: '0 auto' }}>
      <div style={{ marginBottom: '1.25rem' }}>
        <span className="badge badge-pink" style={{ marginBottom: '0.5rem' }}>
          HOST EVENT
        </span>
        <h2 className="serif" style={{ margin: '0 0 0.3rem', fontSize: '1.55rem' }}>
          Host a Limited-Capacity Event
        </h2>
        <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          All holds and confirmations run inside PostgreSQL row-locked transactions with zero
          oversell.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="host-title">Event Title</label>
          <input
            id="host-title"
            type="text"
            placeholder="e.g. Indie Symphony Concert, Systems Workshop, or Campus Fest"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <span className="form-hint">
            Keywords like Concert, Workshop, Campus, Festival, or Sports auto-style your card
            artwork.
          </span>
        </div>

        <div className="form-group">
          <label htmlFor="host-venue">Location / Venue</label>
          <input
            id="host-venue"
            type="text"
            placeholder="e.g. Grand Auditorium, Hall B"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
          <div className="form-group">
            <label htmlFor="host-date">Date &amp; Time</label>
            <input
              id="host-date"
              type="datetime-local"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="host-category">Category</label>
            <select
              id="host-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="host-capacity">Total Seat Capacity</label>
          <input
            id="host-capacity"
            type="number"
            min="1"
            step="1"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            required
          />
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.45rem' }}>
            {QUICK_CAPACITIES.map((qty) => (
              <button
                key={qty}
                type="button"
                className={`city-chip ${Number(capacity) === qty ? 'active' : ''}`}
                onClick={() => setCapacity(qty)}
              >
                {qty} seats
              </button>
            ))}
          </div>
          <span className="form-hint">Fixed capacity limit enforced at the database layer.</span>
        </div>

        <div className="form-group">
          <label htmlFor="host-desc">Description</label>
          <textarea
            id="host-desc"
            rows={3}
            placeholder="Share highlights, entry instructions, or seating notes..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <button type="submit" className="btn btn-pink btn-full" disabled={submitting}>
          {submitting ? 'Publishing Event...' : 'Publish Event'}
        </button>
      </form>
    </div>
  );
}
