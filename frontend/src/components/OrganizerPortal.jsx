import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Download, IndianRupee, MapPin, PlusCircle, ShieldCheck, Sparkles } from './Icons';
import { EVENT_CATEGORIES, HOST_CITIES } from '../utils/eventMetadata';
import { api } from '../api';
import { formatLocalDateTime } from '../utils/dateFormat';
import EventCoverImg from './EventCoverImg';

const PRESET_CAPACITIES = [10, 25, 50, 100];
const CATEGORIES = EVENT_CATEGORIES;

export default function OrganizerPortal({ events, bookings = [], token, onCreateEvent, onOpenEventLedger }) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [venue, setVenue] = useState('HICC Novotel Arena');
  const [eventDate, setEventDate] = useState('2026-12-20 • 19:30');
  const [category, setCategory] = useState('Music');
  const [ticketPrice, setTicketPrice] = useState(799);
  const [totalCapacity, setTotalCapacity] = useState(50);
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [vipTierEnabled, setVipTierEnabled] = useState(true);
  const [stdTierEnabled, setStdTierEnabled] = useState(true);
  const [ecoTierEnabled, setEcoTierEnabled] = useState(false);

  const [selectedEventId, setSelectedEventId] = useState(events[0]?.id || '');
  const [eventReport, setEventReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  useEffect(() => {
    if (!selectedEventId && events.length > 0) {
      setSelectedEventId(events[0].id);
    }
  }, [events, selectedEventId]);

  useEffect(() => {
    if (!token || !selectedEventId) {
      setEventReport(null);
      return;
    }
    let active = true;
    setReportLoading(true);
    api
      .getEventBookings(token, selectedEventId)
      .then((res) => {
        if (active) setEventReport(res);
      })
      .catch(() => {
        if (active) setEventReport(null);
      })
      .finally(() => {
        if (active) setReportLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, selectedEventId, events]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || events[0] || null,
    [events, selectedEventId]
  );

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
        image_url: imageUrl.trim(),
        ticket_price: Number(ticketPrice || 0),
        total_capacity: Number(totalCapacity),
        description: description.trim(),
      });
      setName('');
      setImageUrl('');
      setDescription('');
    } catch (err) {
      setError(err.message || 'Failed to create event');
    } finally {
      setSubmitting(false);
    }
  }

  function exportSelectedEventBookingsCsv() {
    const targetName = selectedEvent?.name || 'All Events';
    const unitPrice = Number(selectedEvent?.ticket_price || 0);
    const reportRows = eventReport?.bookings || [];

    const rows = [
      ['Event', targetName],
      ['Booking ID', 'Hold ID', 'Attendee Name', 'Attendee Email', 'Seats', 'Ticket Value (INR)', 'Status', 'Checked In At', 'Created At'],
      ...reportRows.map((r) => [
        r.id,
        r.hold_id || '',
        `"${(r.attendee_name || '').replace(/"/g, '""')}"`,
        `"${(r.attendee_email || 'Hidden').replace(/"/g, '""')}"`,
        r.seats_count,
        r.status === 'CONFIRMED' ? unitPrice * Number(r.seats_count || 1) : 0,
        r.status,
        r.checked_in_at || '',
        r.created_at || '',
      ]),
    ];

    if (reportRows.length === 0 && bookings.length > 0) {
      bookings
        .filter((b) => !selectedEvent || b.event_id === selectedEvent.id)
        .forEach((b) =>
          rows.push([b.id, b.hold_id || '', 'Verified Holder', '', b.seats_count, unitPrice * (b.seats_count || 1), b.status, b.checked_in_at || '', b.created_at || ''])
        );
    }

    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seatlock-bookings-${targetName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const reportStats = eventReport?.stats || {
    total_capacity: selectedEvent?.total_capacity || 0,
    available_seats: selectedEvent?.available_seats || 0,
    active_holds: selectedEvent?.active_holds || 0,
    confirmed_seats: selectedEvent?.confirmed_bookings || 0,
    checked_in_seats: 0,
    gross_revenue:
      Number(selectedEvent?.confirmed_bookings || 0) * Number(selectedEvent?.ticket_price || 0),
  };

  const occupancyPct =
    reportStats.total_capacity > 0
      ? Math.round((reportStats.confirmed_seats / reportStats.total_capacity) * 100)
      : 0;

  return (
    <div className="sl-container">
      {/* Global Summary Performance Bar */}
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

      {/* Selected Event Sales, Holds & Revenue + Export Bookings (CSV) */}
      {events.length > 0 && (
        <div className="glass-panel" style={{ marginBottom: 22 }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, flex: 1 }}>
              {selectedEvent && (
                <EventCoverImg
                  event={selectedEvent}
                  className="modal-cover-thumb"
                  style={{ width: 64, height: 44 }}
                />
              )}
              <span className="badge-pill badge-emerald">ORGANIZER SALES ANALYTICS</span>
              <select
                className="sl-select"
                style={{ width: 'auto', minWidth: 260 }}
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} ({ev.confirmed_bookings}/{ev.total_capacity} sold)
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              {selectedEvent && (
                <button
                  type="button"
                  className="btn btn-glass btn-sm"
                  onClick={() => onOpenEventLedger(selectedEvent)}
                >
                  <ShieldCheck size={14} /> Audit Ledger
                </button>
              )}
              <button type="button" className="btn btn-cyan-solid btn-sm" onClick={exportSelectedEventBookingsCsv}>
                <Download size={14} /> Export Bookings (CSV)
              </button>
            </div>
          </div>

          <div className="kpi-bar" style={{ marginBottom: 0 }}>
            <div className="kpi-tile">
              <div className="k-label">Confirmed Sold</div>
              <div className="k-val" style={{ color: 'var(--emerald-bright)' }}>
                {reportLoading ? '...' : reportStats.confirmed_seats}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {occupancyPct}% of {reportStats.total_capacity} seats
              </div>
            </div>
            <div className="kpi-tile">
              <div className="k-label">Active 120s Holds</div>
              <div className="k-val" style={{ color: 'var(--amber)' }}>
                {reportLoading ? '...' : reportStats.active_holds}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Pending checkout locks</div>
            </div>
            <div className="kpi-tile">
              <div className="k-label">Gross Revenue</div>
              <div className="k-val" style={{ color: 'var(--cyan-bright)' }}>
                ₹{Number(reportStats.gross_revenue || 0).toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {reportStats.checked_in_seats} checked in at gate
              </div>
            </div>
            <div className="kpi-tile">
              <div className="k-label">Event Schedule</div>
              <div style={{ fontWeight: 700, fontSize: '0.94rem', marginTop: 8 }}>
                {formatLocalDateTime(selectedEvent?.event_date)}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {selectedEvent?.venue}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Host Event Form & Tiered Pricing */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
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
                Event Cover Photo URL (Optional)
              </label>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <div
                  style={{
                    position: 'relative',
                    width: 80,
                    height: 46,
                    borderRadius: 10,
                    overflow: 'hidden',
                    border: '1px solid rgba(6, 182, 212, 0.35)',
                    flexShrink: 0,
                    background: '#090d16',
                  }}
                >
                  <EventCoverImg
                    event={{ name: name || category, venue, category, image_url: imageUrl }}
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
                <input
                  className="sl-input"
                  type="url"
                  placeholder="Auto-match by Category (or paste https://...)"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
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

        {/* Tiered Pricing & Occupancy Chart */}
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
                    background: 'var(--bg-inset)',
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
        </div>
      </div>
    </div>
  );
}
