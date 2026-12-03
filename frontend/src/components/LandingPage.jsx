import React, { useMemo, useState } from 'react';
import { ArrowRight, Lock, Search, ShieldCheck, Sparkles, Ticket, Zap } from './Icons';
import { isBenchmarkEvent } from '../utils/eventMetadata';

const CITIES = ['Hyderabad', 'Bengaluru', 'Mumbai', 'Delhi'];

export default function LandingPage({
  events,
  onSearchEvents,
  onSelectCity,
  onQuickLock,
  onNavigateAuth,
  onNavigateLiveEvents,
  holdingBusy,
}) {
  const [query, setQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('Hyderabad');
  const [previewSection, setPreviewSection] = useState('Sec A1 • Row 4');

  const topEvent = useMemo(() => {
    return (
      events.find((e) => !isBenchmarkEvent(e) && Number(e.available_seats) > 0) ||
      events.find((e) => Number(e.available_seats) > 0) ||
      events[0] || {
        id: null,
        name: 'Hyderabad Neon Arena Live',
        venue: 'Gachibowli Indoor Stadium, Hyderabad',
        total_capacity: 1000,
        available_seats: 650,
        active_holds: 120,
        confirmed_bookings: 230,
        ticket_price: 799,
      }
    );
  }, [events]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    onSearchEvents(query);
  }

  return (
    <div className="sl-container">
      {/* Split Hero */}
      <section className="hero-grid">
        <div>
          <div className="badge-pill badge-emerald" style={{ marginBottom: 16 }}>
            <Sparkles size={13} /> REAL-TIME POSTGRESQL LOCKING ENGINE
          </div>

          <h1 className="hero-h1">
            Zero Overselling.
            <br />
            <span>Instant Seat Locks.</span>
          </h1>

          <p
            style={{
              margin: '0 0 24px',
              color: 'var(--text-muted)',
              fontSize: '1.04rem',
              lineHeight: 1.6,
              maxWidth: 540,
            }}
          >
            Secure, real-time ticket holding without double-selling or abandoned carts. Reserve exact seats for 120 seconds with atomic PostgreSQL row locks and idempotent checkout.
          </p>

          {/* Quick City/Event Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="glass-panel"
            style={{ padding: 14, borderRadius: 18, maxWidth: 560, marginBottom: 22 }}
          >
            <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search
                  size={17}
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
                  placeholder="Search (event, artist, or venue)"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-aurora">
                Find Seats <ArrowRight size={15} />
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              {CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  className={`chip-pill ${selectedCity === city ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedCity(city);
                    onSelectCity(city);
                  }}
                >
                  {city}
                </button>
              ))}
            </div>
          </form>

          {/* 3-Step Compact Flow Strip (Matching Mockup 1) */}
          <div
            className="glass-panel"
            style={{
              padding: '12px 16px',
              borderRadius: 16,
              maxWidth: 560,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 10,
              fontSize: '0.8rem',
            }}
          >
            <span style={{ fontWeight: 700, color: 'var(--text-muted)' }}>3-step flow:</span>
            <span className="badge-pill badge-cyan mono">G1–G5</span>
            <span style={{ color: 'var(--text-muted)' }}>→</span>
            <span className="badge-pill badge-emerald mono">G1 • Lock Seat</span>
            <span style={{ color: 'var(--text-muted)' }}>→</span>
            <span className="badge-pill badge-amber mono">G2 • 120s Hold</span>
            <span style={{ color: 'var(--text-muted)' }}>→</span>
            <span className="badge-pill badge-emerald mono">G5 • Confirm</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 22 }}>
            <button type="button" className="btn btn-aurora" onClick={onNavigateLiveEvents}>
              Explore Live Events <ArrowRight size={16} />
            </button>
            <button type="button" className="btn btn-glass" onClick={() => onNavigateAuth('signup')}>
              Host / Organizer Portal
            </button>
          </div>
        </div>

        {/* Right: Interactive Live 3D-Style Stage & Seat Preview Card */}
        <div className="stage-preview-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span className="badge-pill badge-emerald">
              <span className="pulse-dot" /> LIVE 3D ARENA PREVIEW
            </span>
            <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--cyan-bright)' }}>
              {topEvent.available_seats} / {topEvent.total_capacity} open
            </span>
          </div>

          {/* Floating Callouts */}
          <div className="stage-callout" style={{ top: 96, left: 26, borderColor: 'rgba(6, 182, 212, 0.55)' }}>
            <span style={{ color: 'var(--emerald-bright)' }}>●</span> {previewSection}
          </div>
          <div className="stage-callout" style={{ bottom: 96, right: 26, borderColor: 'rgba(245, 158, 11, 0.55)' }}>
            <Lock size={12} style={{ verticalAlign: '-2px', marginRight: 5, color: '#fbbf24' }} />
            Locking seat (120s)...
          </div>

          {/* Isometric SVG Neon Arena */}
          <div
            style={{
              background: 'radial-gradient(circle at 50% 45%, rgba(6,182,212,0.18), rgba(10,17,32,0.94) 72%)',
              borderRadius: 18,
              border: '1px solid rgba(148,163,184,0.2)',
              padding: '18px 12px',
              textAlign: 'center',
              color: '#f8fafc',
            }}
          >
            <svg viewBox="0 0 420 260" width="100%" height="230" aria-label="Interactive 3D Arena Stage">
              <defs>
                <linearGradient id="stageNeon" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
                <radialGradient id="floorGlow" cx="50%" cy="48%" r="50%">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
                </radialGradient>
              </defs>

              <ellipse cx="210" cy="145" rx="185" ry="95" fill="url(#floorGlow)" />

              {/* Outer Balcony Tier Arcs (clickable tiers) */}
              <path
                d="M 45 140 C 55 215, 365 215, 375 140"
                fill="none"
                stroke="#10b981"
                strokeWidth="12"
                strokeDasharray="6 4"
                style={{ cursor: 'pointer' }}
                onClick={() => setPreviewSection('Sec Emerald • Bowl')}
              />
              <path
                d="M 75 135 C 85 192, 335 192, 345 135"
                fill="none"
                stroke="#06b6d4"
                strokeWidth="11"
                strokeDasharray="6 4"
                style={{ cursor: 'pointer' }}
                onClick={() => setPreviewSection('Sec A1 • Front Tier')}
              />
              <path
                d="M 105 132 C 115 170, 305 170, 315 132"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="9"
                strokeDasharray="5 4"
                style={{ cursor: 'pointer' }}
                onClick={() => setPreviewSection('VIP Floor • Row A')}
              />

              {/* Side Left / Right Seating Wings */}
              <path
                d="M 55 110 C 48 135, 62 158, 92 172"
                fill="none"
                stroke="#ec4899"
                strokeWidth="10"
                strokeDasharray="5 4"
                style={{ cursor: 'pointer' }}
                onClick={() => setPreviewSection('Sec West • Club')}
              />
              <path
                d="M 365 110 C 372 135, 358 158, 328 172"
                fill="none"
                stroke="#eab308"
                strokeWidth="10"
                strokeDasharray="5 4"
                style={{ cursor: 'pointer' }}
                onClick={() => setPreviewSection('Sec East • Club')}
              />

              {/* Center Stage Deck & Thruster */}
              <ellipse cx="210" cy="112" rx="48" ry="20" fill="#0e172a" stroke="#22d3ee" strokeWidth="2.5" />
              <polygon
                points="170,42 250,42 265,86 155,86"
                fill="rgba(16,185,129,0.22)"
                stroke="url(#stageNeon)"
                strokeWidth="2"
              />
              <text
                x="210"
                y="68"
                textAnchor="middle"
                fill="#ecfdf5"
                fontSize="11"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                LIVE STAGE
              </text>
            </svg>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                paddingTop: 10,
                borderTop: '1px solid rgba(148,163,184,0.14)',
              }}
            >
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 700, fontSize: '0.94rem', color: '#f8fafc' }}>{topEvent.name}</div>
                <div style={{ fontSize: '0.76rem', color: '#cbd5e1' }}>
                  {topEvent.venue || 'Main Arena'} •{' '}
                  {Number(topEvent.ticket_price) > 0 ? `₹${topEvent.ticket_price}` : 'Free'}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-aurora btn-sm"
                disabled={holdingBusy}
                onClick={() => (topEvent.id ? onQuickLock(topEvent, 1) : onNavigateLiveEvents())}
              >
                <Ticket size={14} /> {holdingBusy ? 'Locking...' : 'Lock 1 Seat (120s)'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step G1-G5 Visual Architecture Strip */}
      <section id="how-g1-g5-works" style={{ marginTop: 26 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <span className="badge-pill badge-cyan" style={{ marginBottom: 6 }}>
              <ShieldCheck size={13} /> PRODUCTION GUARANTEE PIPELINE
            </span>
            <h2 className="display-font" style={{ margin: 0, fontSize: '1.65rem' }}>
              How SeatLock G1–G5 Architecture Prevents Overselling
            </h2>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 16,
          }}
        >
          {[
            {
              step: 'STEP 01 • G1 ROW LOCK',
              title: 'PostgreSQL FOR UPDATE Serialization',
              desc: 'When multiple attendees click the last seat simultaneously, transactions serialize cleanly on the event row so capacity never turns negative.',
              badge: 'badge-emerald',
            },
            {
              step: 'STEP 02 • G2 & G3 CHECKOUT',
              title: '120s Atomic Hold & Idempotent Payment',
              desc: 'Temporary locks reserve inventory for 2 minutes (+60s extend). Retrying checkout with the same idempotency_key never double-charges.',
              badge: 'badge-cyan',
            },
            {
              step: 'STEP 03 • G4 & G5 LEDGER',
              title: 'Owner Refunds & Exact Reconciliation',
              desc: 'Cancellations verify server-side ownership, auto-notify the priority waitlist, and maintain Capacity = Available + Held + Booked at all times.',
              badge: 'badge-amber',
            },
          ].map((card) => (
            <div key={card.step} className="glass-panel" style={{ padding: 20 }}>
              <span className={`badge-pill ${card.badge} mono`} style={{ marginBottom: 10 }}>
                <Zap size={12} /> {card.step}
              </span>
              <h3 className="display-font" style={{ margin: '0 0 8px', fontSize: '1.14rem' }}>
                {card.title}
              </h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                {card.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
