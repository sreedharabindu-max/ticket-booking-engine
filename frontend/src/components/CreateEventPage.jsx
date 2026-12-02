import React, { useState } from 'react';
import { Calendar, IndianRupee, MapPin, PlusCircle, Sparkles } from './Icons';

const PRESETS = [
  {
    name: 'Hyderabad Indie Symphony Night',
    venue: 'Shilpakala Vedika, Hyderabad',
    event_date: '2026-12-18 • 19:30',
    category: 'Music',
    total_capacity: 120,
    ticket_price: 799,
    description: 'Live 24-piece acoustic orchestra & indie rock crossover under dome lighting.',
  },
  {
    name: 'Distributed Systems & AI Summit',
    venue: 'HICC Novotel Arena, Hyderabad',
    event_date: '2026-12-21 • 09:30',
    category: 'Technology',
    total_capacity: 150,
    ticket_price: 1299,
    description: 'Hands-on systems engineering keynotes on high-throughput ticketing & Postgres locking.',
  },
  {
    name: 'Bengaluru Midnight Standup Gala',
    venue: 'Chowdiah Memorial Hall, Bengaluru',
    event_date: '2026-12-24 • 20:00',
    category: 'Comedy',
    total_capacity: 98,
    ticket_price: 499,
    description: 'Two hours of unscripted crowd work and observational standup comedy.',
  },
];

const CATEGORIES = ['Music', 'Technology', 'Arts & Design', 'Comedy', 'Sports', 'General'];
const QUICK_PRICES = [0, 499, 799, 1499];
const QUICK_CAPACITIES = [10, 50, 120, 300];

export default function CreateEventPage({ onCreate, onCancel }) {
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('Shilpakala Vedika, Hyderabad');
  const [eventDate, setEventDate] = useState('2026-12-22 • 19:00');
  const [category, setCategory] = useState('Music');
  const [ticketPrice, setTicketPrice] = useState(799);
  const [totalCapacity, setTotalCapacity] = useState(120);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function applyPreset(preset) {
    setName(preset.name);
    setVenue(preset.venue);
    setEventDate(preset.event_date);
    setCategory(preset.category);
    setTotalCapacity(preset.total_capacity);
    setTicketPrice(preset.ticket_price);
    setDescription(preset.description);
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onCreate({
        name: name.trim(),
        venue: venue.trim() || 'Main Auditorium Arena',
        event_date: eventDate.trim(),
        category,
        total_capacity: Number(totalCapacity),
        ticket_price: Number(ticketPrice || 0),
        description: description.trim(),
      });
    } catch (err) {
      setError(err.message || 'Could not publish event');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 820, margin: '0 auto' }}>
      <div className="dark-panel" style={{ padding: 28 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div>
            <span className="badge-pill badge-published" style={{ marginBottom: 8 }}>
              <Sparkles size={12} /> ORGANIZER STUDIO
            </span>
            <h2 className="serif-display" style={{ margin: 0, fontSize: '1.8rem' }}>
              Host & Publish a Ticketed Event
            </h2>
          </div>
          {onCancel && (
            <button type="button" className="btn btn-dark btn-sm" onClick={onCancel}>
              Back to Hub
            </button>
          )}
        </div>

        {/* 1-Click Presets */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
            1-Click Real-World Presets:
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {PRESETS.map((p) => (
              <button key={p.name} type="button" className="city-chip" onClick={() => applyPreset(p)}>
                + {p.name} (₹{p.ticket_price})
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div
            style={{
              marginBottom: 16,
              padding: '10px 14px',
              borderRadius: 12,
              background: 'var(--danger-soft)',
              border: '1px solid rgba(239,68,68,0.35)',
              color: '#fca5a5',
              fontSize: '0.84rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                Event Title
              </label>
              <input
                className="sl-input"
                type="text"
                required
                placeholder="e.g. Hyderabad Synthwave Festival"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                Category
              </label>
              <select className="sl-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                <MapPin size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                Venue & City
              </label>
              <input
                className="sl-input"
                type="text"
                required
                placeholder="City / Hall"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                <Calendar size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                Date & Showtime
              </label>
              <input
                className="sl-input"
                type="text"
                placeholder="2026-12-28 • 19:30"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                <IndianRupee size={13} style={{ verticalAlign: '-2px', marginRight: 3 }} />
                Ticket Price (₹ — set 0 for Free)
              </label>
              <input
                className="sl-input"
                type="number"
                min={0}
                max={100000}
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                {QUICK_PRICES.map((pr) => (
                  <button
                    key={pr}
                    type="button"
                    className={`city-chip ${Number(ticketPrice) === pr ? 'active' : ''}`}
                    onClick={() => setTicketPrice(pr)}
                  >
                    {pr === 0 ? 'Free (₹0)' : `₹${pr}`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
                Total Seat Capacity
              </label>
              <input
                className="sl-input"
                type="number"
                min={1}
                max={10000}
                required
                value={totalCapacity}
                onChange={(e) => setTotalCapacity(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                {QUICK_CAPACITIES.map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    className={`city-chip ${Number(totalCapacity) === cap ? 'active' : ''}`}
                    onClick={() => setTotalCapacity(cap)}
                  >
                    {cap} seats
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6 }}>
              Event Description
            </label>
            <textarea
              className="sl-input"
              rows={3}
              placeholder="Highlights, seating tiers, or entry guidelines..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="submit" className="btn btn-emerald" disabled={submitting}>
              <PlusCircle size={16} />
              {submitting ? 'Publishing Event...' : 'Publish Live Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
