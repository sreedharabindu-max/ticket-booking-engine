import React, { useMemo, useState } from 'react';
import { Calendar, Check, Download, IndianRupee, MapPin, PlusCircle, ShieldCheck, Sparkles } from './Icons';
import { EVENT_CATEGORIES, HOST_CITIES } from '../utils/eventMetadata';

const PRESET_CAPACITIES = [10, 25, 50, 100];
const CATEGORIES = EVENT_CATEGORIES;

export default function OrganizerPortal({ events, bookings = [], onCreateEvent, onOpenEventLedger }) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [venue, setVenue] = useState('HICC Novotel Arena');
  const [eventDate, setEventDate] = useState('2026-12-20 • 19:30');
  const [category, setCategory] = useState('Music');
  const [ticketPrice, setTicketPrice] = useState(799);
  const [totalCapacity, setTotalCapacity] = useState(50);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [vipTierEnabled, setVipTierEnabled] = useState(true);
  const [stdTierEnabled, setStdTierEnabled] = useState(true);
  const [ecoTierEnabled, setEcoTierEnabled] = useState(false);

  const totals = useMemo(() => {
    const capacity = events.reduce((s, e) => s + Number(e.total_capacity || 0), 0);
    const available = events.reduce((s, e) => s + Number(e.available_seats || 0), 0);
    const held = events.reduce((s, e) => s + Number(e.active_holds || 0), 0);
    const booked = events.reduce((s, e) => s + Number(e.confirmed_bookings || 0), 0);
    return {
      capacity,
      available,
      held,
      booked,
      reconciled: capacity === available + held + booked,
    };
  }, [events]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const cleanVenueBase = venue.trim() || 'Main Arena';
      const formattedVenue = cleanVenueBase.toLowerCase().includes(city.toLowerCase())
        ? cleanVenueBase
        : `${cleanVenueBase}, ${city}`;
      await onCreateEvent({
        name: name.trim(),
        city,
        venue: formattedVenue,
        event_date: eventDate.trim(),
        category,
        ticket_price: Number(ticketPrice || 0),
        total_capacity: Number(totalCapacity),
        description: description.trim(),
      });
      setName('');
      setDescription('');
    } catch (err) {
      setError(err.message || 'Failed to create event');
    } finally {
      setSubmitting(false);
    }
  }

  function exportAttendeesCsv() {
    const rows = [
      ['Event', 'Venue', 'Capacity', 'Available', 'Held', 'Booked', 'Ticket Price', 'G5 Reconciled'],
      ...events.map((e) => {
        const cap = Number(e.total_capacity || 0);
        const av = Number(e.available_seats || 0);
        const h = Number(e.active_holds || 0);
        const b = Number(e.confirmed_bookings || 0);
        return [
          `"${(e.name || '').replace(/"/g, '""')}"`,
          `"${(e.venue || '').replace(/"/g, '""')}"`,
          cap,
          av,
          h,
          b,
          e.ticket_price || 0,
          cap === av + h + b ? 'YES' : 'NO',
        ];
      }),
    ];
    if (bookings.length > 0) {
      rows.push([]);
      rows.push(['Booking ID', 'Event', 'Seats', 'Status', 'Created At']);
      bookings.forEach((b) =>
        rows.push([b.id, `"${(b.event_name || '').replace(/"/g, '""')}"`, b.seats_count, b.status, b.created_at])
      );
    }
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'seatlock-organizer-attendees.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="sl-container">
      {/* Summary Performance Bar (G5 Reconciliation — Matching Screenshot 6) */}
      <div
        className="glass-panel"
        style={{
          marginBottom: 22,
          borderColor: 'rgba(16, 185, 129, 0.38)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'center' }}>
          <div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Total Capacity: </span>
            <strong className="mono">{totals.capacity}</strong>
          </div>
          <div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Live Available: </span>
            <strong className="mono" style={{ color: 'var(--emerald-bright)' }}>
              {totals.available}
            </strong>
          </div>
          <div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Pending Holds: </span>
            <strong className="mono" style={{ color: 'var(--amber)' }}>
              {totals.held}
            </strong>
          </div>
          <div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Confirmed Passes: </span>
            <strong className="mono" style={{ color: 'var(--cyan-bright)' }}>
              {totals.booked}
            </strong>
          </div>
        </div>

        <span className={`badge-pill ${totals.reconciled ? 'badge-emerald' : 'badge-danger'}`}>
          <Check size={13} /> {totals.reconciled ? 'G5 Reconciled' : 'Sync Pending'}
        </span>
      </div>

      {/* Main Split: Host an Event Centered Card + Tiered Pricing & Occupancy Chart */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
        {/* Host an Event Form Card */}
        <div className="glass-panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <span className="badge-pill badge-cyan" style={{ marginBottom: 6 }}>
                <Sparkles size={12} /> HOST AN EVENT
              </span>
              <h2 className="display-font" style={{ margin: 0, fontSize: '1.5rem' }}>
                Publish Ticketed Event
              </h2>
            </div>
            <button type="button" className="btn btn-cyan-solid btn-sm" onClick={exportAttendeesCsv}>
              <Download size={14} /> Export Attendees (CSV)
            </button>
          </div>

          {error && (
            <div
              style={{
                marginBottom: 14,
                padding: '9px 12px',
                borderRadius: 10,
                background: 'var(--danger-soft)',
                color: '#fca5a5',
                fontSize: '0.82rem',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}>
                  Event Title
                </label>
                <input
                  className="sl-input"
                  type="text"
                  required
                  placeholder="e.g. Aurora Synth Live"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}>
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

            <div style={{ display: 'grid', gridTemplateColumns: '0.8fr 1.1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}>
                  City
                </label>
                <select className="sl-select" value={city} onChange={(e) => setCity(e.target.value)}>
                  {HOST_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}>
                  <MapPin size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  Venue
                </label>
                <input
                  className="sl-input"
                  type="text"
                  required
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}>
                  <Calendar size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  Date & Time
                </label>
                <input
                  className="sl-input"
                  type="text"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}>
                  Seat Capacity (Preset Chips)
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
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {PRESET_CAPACITIES.map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      className={`chip-pill ${Number(totalCapacity) === cap ? 'active' : ''}`}
                      onClick={() => setTotalCapacity(cap)}
                    >
                      {cap} seats
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}>
                  <IndianRupee size={12} style={{ verticalAlign: '-2px', marginRight: 3 }} />
                  Ticket Price (₹)
                </label>
                <input
                  className="sl-input"
                  type="number"
                  min={0}
                  max={100000}
                  value={ticketPrice}
                  onChange={(e) => setTicketPrice(e.target.value)}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {[0, 499, 799, 1499].map((pr) => (
                    <button
                      key={pr}
                      type="button"
                      className={`chip-pill ${Number(ticketPrice) === pr ? 'active' : ''}`}
                      onClick={() => setTicketPrice(pr)}
                    >
                      {pr === 0 ? 'Free' : `₹${pr}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6 }}>
                Event Summary
              </label>
              <textarea
                className="sl-input"
                rows={2}
                placeholder="Acoustic lineup, seating policy, or entry notes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-aurora" disabled={submitting}>
              <PlusCircle size={16} />
              {submitting ? 'Publishing...' : 'Publish Live Event'}
            </button>
          </form>
        </div>

        {/* Tiered Pricing Manager & Live Occupancy Chart */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="glass-panel">
            <h3 className="display-font" style={{ margin: '0 0 14px', fontSize: '1.14rem' }}>
              Tiered Pricing Manager
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                {
                  label: `VIP Rows A–B (₹${Math.round(Number(ticketPrice || 500) * 1.5)})`,
                  on: vipTierEnabled,
                  toggle: () => setVipTierEnabled((v) => !v),
                },
                {
                  label: `Standard Rows C–E (₹${Number(ticketPrice || 500)})`,
                  on: stdTierEnabled,
                  toggle: () => setStdTierEnabled((v) => !v),
                },
                {
                  label: `Balcony Rows F–H (₹${Math.round(Number(ticketPrice || 500) * 0.75)})`,
                  on: ecoTierEnabled,
                  toggle: () => setEcoTierEnabled((v) => !v),
                },
              ].map((tier) => (
                <div
                  key={tier.label}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'rgba(9,13,22,0.74)',
                    border: `1px solid ${tier.on ? 'rgba(16,185,129,0.4)' : 'var(--border)'}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.84rem',
                  }}
                >
                  <span>{tier.label}</span>
                  <button
                    type="button"
                    className={`switch-track ${tier.on ? 'on' : ''}`}
                    onClick={tier.toggle}
                  >
                    <span className="switch-thumb" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Live Occupancy & Sales Velocity Chart */}
          <div className="glass-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 className="display-font" style={{ margin: 0, fontSize: '1.14rem' }}>
                Live Occupancy & Sales Velocity
              </h3>
              <span className="badge-pill badge-emerald mono">SSE LIVE</span>
            </div>
            <svg viewBox="0 0 360 120" width="100%" height="120">
              {[
                { x: 18, h: 32, h2: 18 },
                { x: 64, h: 52, h2: 28 },
                { x: 110, h: 46, h2: 36 },
                { x: 156, h: 72, h2: 44 },
                { x: 202, h: 64, h2: 56 },
                { x: 248, h: 86, h2: 62 },
                { x: 294, h: 95, h2: 74 },
              ].map((bar, i) => (
                <g key={i}>
                  <rect x={bar.x} y={110 - bar.h} width="12" height={bar.h} rx="4" fill="#10b981" opacity="0.88" />
                  <rect x={bar.x + 15} y={110 - bar.h2} width="12" height={bar.h2} rx="4" fill="#06b6d4" opacity="0.88" />
                </g>
              ))}
              <polyline
                fill="none"
                stroke="#34d399"
                strokeWidth="2.5"
                points="24,78 70,58 116,64 162,38 208,46 254,24 300,15"
              />
            </svg>
          </div>

          {/* Quick G5 Ledger Access per Event */}
          <div className="glass-panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <ShieldCheck size={16} color="var(--cyan-bright)" />
              <strong style={{ fontSize: '0.94rem' }}>Event Ledger Inspector (G5)</strong>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {events.slice(0, 5).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  className="chip-pill"
                  onClick={() => onOpenEventLedger(ev)}
                >
                  {ev.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
