import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Calendar, Check, Clock, Copy, Heart, MapPin, Search, ShieldCheck, Sparkles, Ticket } from './Icons';
import { EVENT_CATEGORIES, FILTER_CITIES, inferEventCategory, inferEventCity, isBenchmarkEvent } from '../utils/eventMetadata';
import { buildEventShareUrl, formatLocalDateTime } from '../utils/dateFormat';
import EventCoverImg from './EventCoverImg';

const CITIES = FILTER_CITIES;
const CATEGORIES = ['All', ...EVENT_CATEGORIES];

export default function EventsDashboard({
  events,
  activeHoldsCount,
  confirmedBookingsCount,
  waitlistIds = [],
  bookmarks = [],
  initialQuery = '',
  initialCity = 'All Cities',
  initialCategory = 'All',
  savedOnly = false,
  onToggleBookmark,
  onOpenDetails,
  onToggleWaitlist,
  onOpenSavedTab,
}) {
  const [search, setSearch] = useState(initialQuery);
  const [city, setCity] = useState(initialCity || 'All Cities');
  const [category, setCategory] = useState(initialCategory || 'All');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  async function copyEventLink(evId) {
    try {
      const shareUrl = buildEventShareUrl(evId);
      if (shareUrl && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedId(evId);
      setTimeout(() => setCopiedId((c) => (c === evId ? null : c)), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  useEffect(() => {
    setSearch(initialQuery || '');
  }, [initialQuery]);

  useEffect(() => {
    setCity(initialCity || 'All Cities');
  }, [initialCity]);

  useEffect(() => {
    setCategory(initialCategory || 'All');
  }, [initialCategory]);

  const totalOpenSeats = useMemo(
    () => events.reduce((acc, ev) => acc + Number(ev.available_seats || 0), 0),
    [events]
  );

  // Instant in-app alert banner whenever any waitlisted sold-out event reopens seats!
  const reopenedWaitlistEvents = useMemo(
    () => events.filter((ev) => waitlistIds.includes(ev.id) && Number(ev.available_seats || 0) > 0),
    [events, waitlistIds]
  );

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = events.filter((ev) => {
      if (savedOnly && !bookmarks.includes(ev.id)) return false;
      const resolvedCity = inferEventCity(ev);
      const resolvedCategory = inferEventCategory(ev);
      const hay = `${ev.name || ''} ${ev.venue || ''} ${ev.organizer_name || ''} ${resolvedCategory} ${resolvedCity}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (city !== 'All Cities' && resolvedCity !== city) return false;
      if (category !== 'All' && resolvedCategory !== category) return false;
      if (availableOnly && Number(ev.available_seats || 0) <= 0) return false;
      return true;
    });

    // Prioritize real ticketed events at the top; place automated G1/G3-G5 benchmark events at the bottom
    const realEvents = matched.filter((ev) => !isBenchmarkEvent(ev));
    const benchmarkEvents = matched.filter((ev) => isBenchmarkEvent(ev));
    return [...realEvents, ...benchmarkEvents];
  }, [events, savedOnly, bookmarks, search, city, category, availableOnly]);

  return (
    <div className="sl-container">
      {/* Waitlist Reopen Instant Banner */}
      {reopenedWaitlistEvents.map((ev) => (
        <div
          key={ev.id}
          className="glass-panel"
          style={{
            marginBottom: 18,
            padding: '12px 18px',
            borderColor: 'var(--emerald)',
            background: 'linear-gradient(90deg, rgba(16,185,129,0.22), rgba(6,182,212,0.16))',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Bell size={18} color="var(--emerald-bright)" />
            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
              <strong>Priority Waitlist Alert:</strong> {ev.available_seats} seat(s) just reopened for{' '}
              <strong>{ev.name}</strong>!
            </span>
          </div>
          <button type="button" className="btn btn-aurora btn-sm" onClick={() => onOpenDetails(ev)}>
            Claim Reopened Seat
          </button>
        </div>
      ))}

      {/* Top KPI Summary Bar (Matching Screenshot 5) */}
      <div className="kpi-bar">
        <div className="kpi-tile">
          <div className="k-label">Total Events</div>
          <div className="k-val">{events.length}</div>
        </div>
        <div className="kpi-tile">
          <div className="k-label">Available Seats</div>
          <div className="k-val" style={{ color: 'var(--emerald-bright)' }}>
            {totalOpenSeats.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="kpi-tile">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="k-label">Active 120s Holds</span>
            <Clock size={15} color="var(--amber)" />
          </div>
          <div className="k-val" style={{ color: 'var(--amber)' }}>
            {activeHoldsCount}
          </div>
        </div>
        <div className="kpi-tile">
          <div className="k-label">Confirmed Bookings</div>
          <div className="k-val" style={{ color: 'var(--cyan-bright)' }}>
            {confirmedBookingsCount}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="glass-panel" style={{ padding: 18, marginBottom: 22 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            marginBottom: 14,
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 320px', maxWidth: 480 }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              className="sl-input"
              style={{ paddingLeft: 40 }}
              type="text"
              placeholder="Search events, artists, or venues..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            {onOpenSavedTab && (
              <button type="button" className="btn btn-glass btn-sm" onClick={onOpenSavedTab}>
                <Heart size={14} fill={savedOnly ? 'var(--emerald)' : 'none'} color="var(--emerald-bright)" />
                {savedOnly ? 'Showing Saved Events' : `Saved Events (${bookmarks.length})`}
              </button>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '0.84rem', color: 'var(--text-soft)', fontWeight: 600 }}>
                Available Seats Only
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={availableOnly}
                className={`switch-track ${availableOnly ? 'on' : ''}`}
                onClick={() => setAvailableOnly((v) => !v)}
              >
                <span className="switch-thumb" />
              </button>
            </div>
          </div>
        </div>

        {/* City & Category Filter Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {CITIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip-pill ${city === c ? 'active' : ''}`}
              onClick={() => setCity(c)}
            >
              {c}
            </button>
          ))}
          <span style={{ width: 1, height: 22, background: 'var(--border)', margin: '0 4px' }} />
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`chip-pill ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Event Cards Grid */}
      {filteredEvents.length === 0 ? (
        <div className="glass-panel" style={{ textAlign: 'center', padding: 52 }}>
          <Ticket size={36} color="var(--cyan-bright)" style={{ marginBottom: 10 }} />
          <h3 className="display-font" style={{ margin: '0 0 8px' }}>
            {savedOnly ? 'No Saved Events Yet' : 'No Matching Events Found'}
          </h3>
          <p style={{ margin: '0 0 18px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            {savedOnly
              ? 'Click the heart icon on any event card to bookmark it here.'
              : 'Reset filters to browse all live ticketed events.'}
          </p>
          <button
            type="button"
            className="btn btn-aurora btn-sm"
            onClick={() => {
              setSearch('');
              setCity('All Cities');
              setCategory('All');
              setAvailableOnly(false);
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="events-grid">
          {filteredEvents.map((ev) => {
            const cap = Number(ev.total_capacity || 0);
            const avail = Number(ev.available_seats || 0);
            const held = Number(ev.active_holds || 0);
            const booked = Number(ev.confirmed_bookings || 0);
            const reconciled = cap === avail + held + booked;
            const soldOut = avail === 0;
            const pctTaken = cap > 0 ? Math.min(100, Math.round(((held + booked) / cap) * 100)) : 0;
            const isSaved = bookmarks.includes(ev.id);
            const isWaitlisted = waitlistIds.includes(ev.id);
            const cat = inferEventCategory(ev);
            const price = Number(ev.ticket_price || 0);

            return (
              <article key={ev.id} className="ev-card">
                <div className="ev-banner">
                  <EventCoverImg event={ev} className="ev-banner-img" />
                  <div className="ev-banner-fade" />
                  <div className="ev-banner-content">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <span className="badge-pill badge-cyan">{cat}</span>
                        <span className="badge-pill badge-amber">
                          {price > 0 ? `₹${price.toLocaleString('en-IN')}` : 'Free'}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onToggleBookmark(ev.id)}
                        title={isSaved ? 'Remove from Saved Events' : 'Save Event'}
                        style={{
                          borderColor: isSaved ? 'var(--emerald)' : 'rgba(148,163,184,0.35)',
                          background: 'rgba(9,13,22,0.78)',
                        }}
                      >
                        <Heart
                          size={15}
                          fill={isSaved ? '#10b981' : 'none'}
                          color={isSaved ? '#34d399' : '#e2e8f0'}
                        />
                      </button>
                    </div>

                    {soldOut && (
                      <div
                        className="display-font"
                        style={{
                          alignSelf: 'center',
                          padding: '6px 16px',
                          borderRadius: 10,
                          background: 'rgba(239, 68, 68, 0.28)',
                          border: '1px solid rgba(239, 68, 68, 0.55)',
                          color: '#fecaca',
                          fontWeight: 700,
                          letterSpacing: '0.12em',
                          fontSize: '0.92rem',
                          backdropFilter: 'blur(6px)',
                        }}
                      >
                        SOLD OUT
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: '#f1f5f9' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Calendar size={12} color="#22d3ee" />
                        {formatLocalDateTime(ev.event_date)}
                      </span>
                      <span style={{ color: '#cbd5e1' }}>By {ev.organizer_name || 'SeatLock'}</span>
                    </div>
                  </div>
                </div>

                <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
                  <div>
                    <h3 className="display-font" style={{ margin: '0 0 6px', fontSize: '1.18rem' }}>
                      {ev.name}
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      <MapPin size={13} color="var(--emerald-bright)" />
                      <span>{ev.venue || 'Main Auditorium'}</span>
                    </div>
                  </div>

                  {/* Seat Progress Bar */}
                  <div className="ev-progress">
                    <div
                      style={{
                        width: `${soldOut ? 100 : Math.max(4, pctTaken)}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: soldOut
                          ? 'linear-gradient(90deg, #ef4444, #f97316)'
                          : 'linear-gradient(90deg, #10b981, #06b6d4)',
                      }}
                    />
                  </div>

                  {/* Exact Database Counts & Live G5 Reconciliation Badge */}
                  <div
                    className="mono"
                    style={{ fontSize: '0.72rem', color: 'var(--text-soft)', lineHeight: 1.5, textAlign: 'center' }}
                  >
                    Total Capacity: {cap} | Available: {avail} | Held: {held} | Booked: {booked}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <span
                      className={`badge-pill ${reconciled ? 'badge-emerald' : 'badge-danger'}`}
                      style={{ fontSize: '0.72rem' }}
                    >
                      {reconciled ? (
                        <>
                          <Check size={12} /> Reconciled ✓
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={12} /> Syncing Ledger
                        </>
                      )}
                    </span>
                  </div>

                  {/* Primary Action CTA + Share Link */}
                  <div style={{ marginTop: 'auto', display: 'flex', gap: 8 }}>
                    {soldOut ? (
                      <button
                        type="button"
                        className={`btn ${isWaitlisted ? 'btn-danger-glass' : 'btn-cyan-solid'}`}
                        style={{ flex: 1 }}
                        onClick={() => onToggleWaitlist(ev)}
                      >
                        <Sparkles size={15} />
                        {isWaitlisted ? 'On Priority Waitlist (Leave)' : 'Join Priority Waitlist'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-aurora"
                        style={{ flex: 1 }}
                        onClick={() => onOpenDetails(ev)}
                      >
                        Reserve / Hold Seats
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-glass btn-sm"
                      title="Copy Event Link"
                      onClick={() => copyEventLink(ev.id)}
                    >
                      {copiedId === ev.id ? <Check size={14} color="var(--emerald-bright)" /> : <Copy size={14} />}
                      <span>{copiedId === ev.id ? 'Copied' : 'Share'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
