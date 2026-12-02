import { useState } from 'react';
import { api } from '../api';

const CATEGORIES = ['Auto-Detect', 'Concerts', 'Workshops', 'College Events', 'Festivals', 'Sports'];
const QUICK_CAPACITIES = [10, 25, 50, 100];

const PRESETS = [
  {
    label: 'Tech Summit',
    name: 'Cloud & Distributed Systems Summit',
    venue: 'HICC Convention Hall, Hyderabad',
    category: 'Workshops',
    capacity: 50,
    description: 'Deep-dive systems architecture sessions with live seat-locking demo.',
  },
  {
    label: 'Live Concert',
    name: 'Midnight Acoustic & Synth Live',
    venue: 'Skyline Amphitheatre, Bengaluru',
    category: 'Concerts',
    capacity: 80,
    description: 'Outdoor amphitheatre showcase with VIP Front, Main Floor & Balcony zones.',
  },
  {
    label: 'Campus Hackathon',
    name: 'National Engineering Hackathon 2026',
    venue: 'Main Innovation Block, Campus',
    category: 'College Events',
    capacity: 60,
    description: '24-hour student build sprint with workshops and finals showcase.',
  },
  {
    label: 'Sports Final',
    name: 'Premier Floodlit Championship',
    venue: 'National Arena, Court A',
    category: 'Sports',
    capacity: 100,
    description: 'Championship finals with instant QR passbook verification at entry.',
  },
];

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

  const applyPreset = (p) => {
    setName(p.name);
    setVenue(p.venue);
    setCategory(p.category);
    setCapacity(p.capacity);
    setDescription(p.description);
    notify('info', `Loaded "${p.label}" template — customize or publish!`);
  };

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
    <div style={{ maxWidth: '720px', margin: '0 auto' }} className="stack">
      <div className="bento-card">
        <span className="tag-pill tag-cobalt">1-Click Event Templates</span>
        <p style={{ margin: '0.45rem 0 0.75rem', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          Pre-fill realistic event details with a single click or enter your own below.
        </p>
        <div className="filter-chips">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="chip-btn" onClick={() => applyPreset(p)}>
              + {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bento-card">
        <div style={{ marginBottom: '1.1rem' }}>
          <span className="tag-pill tag-emerald" style={{ marginBottom: '0.45rem' }}>
            Host Limited-Capacity Event
          </span>
          <h2 style={{ margin: '0.35rem 0 0.25rem' }}>Publish New Event</h2>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            All capacity bounds are enforced at the PostgreSQL schema &amp; transaction layer.
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="host-title">Event Title</label>
            <input
              id="host-title"
              type="text"
              placeholder="e.g. Cloud Systems Summit, Live Concert, or Campus Fest"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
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
            <div className="filter-chips" style={{ marginTop: '0.45rem' }}>
              {QUICK_CAPACITIES.map((qty) => (
                <button
                  key={qty}
                  type="button"
                  className={`chip-btn ${Number(capacity) === qty ? 'active' : ''}`}
                  onClick={() => setCapacity(qty)}
                >
                  {qty} seats
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="host-desc">Description</label>
            <textarea
              id="host-desc"
              rows={3}
              placeholder="Highlights, entry instructions, or seating notes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-cobalt btn-full" disabled={submitting}>
            {submitting ? 'Publishing Event...' : 'Publish Event'}
          </button>
        </form>
      </div>
    </div>
  );
}
