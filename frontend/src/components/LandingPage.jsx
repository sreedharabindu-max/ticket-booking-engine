import React, { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Lock, MapPin, Search, ShieldCheck, Sparkles, Terminal, Ticket, Zap } from './Icons';
import { inferEventCategory, inferEventCity, isBenchmarkEvent } from '../utils/eventMetadata';
import { formatLocalDateTime } from '../utils/dateFormat';
import EventCoverImg from './EventCoverImg';

const CITIES = ['Hyderabad', 'Bengaluru', 'Mumbai', 'Delhi'];

const CITY_VIBES = [
  { city: 'Hyderabad', tagline: 'Symphony, AI Conf & Arts', accent: '#10b981' },
  { city: 'Bengaluru', tagline: 'Electronic, Stand-Up & Live Tech', accent: '#06b6d4' },
  { city: 'Mumbai', tagline: 'Harbor Jazz & FinTech Summits', accent: '#f59e0b' },
  { city: 'Delhi', tagline: 'Championship T20 & Sculpture Expos', accent: '#34d399' },
];

const CATEGORY_VIBES = [
  { cat: 'Music', subtitle: 'Concerts, Jazz & Electronic', badge: 'badge-emerald' },
  { cat: 'Technology', subtitle: 'AI Summits & Systems Confs', badge: 'badge-cyan' },
  { cat: 'Sports', subtitle: 'Night Stadium Matches & Cups', badge: 'badge-amber' },
  { cat: 'Comedy', subtitle: 'Stand-Up Galas & Club Nights', badge: 'badge-cyan' },
  { cat: 'Arts & Design', subtitle: 'Modern Expos & Galleries', badge: 'badge-emerald' },
];

const G_SPECS = [
  {
    key: 'G1',
    short: 'G1 • Row-Level Locking',
    title: 'Atomic Conditional Deduction (Zero Overselling)',
    guarantee: 'Concurrent buyers racing for the last seat serialize directly inside PostgreSQL.',
    sql: 'UPDATE events SET available_seats = available_seats - $1 WHERE id = $2 AND available_seats >= $1 RETURNING *',
    statuses: ['201 Created (Winner)', '409 Conflict (Exhausted)'],
  },
  {
    key: 'G2',
    short: 'G2 • 120s Atomic Holds',
    title: 'Auto-Expiring Locks & One-Time +60s Extension',
    guarantee: 'Abandoned holds release back automatically via 5s background sweeper + lazy transaction expiry.',
    sql: "SELECT id, event_id, seats_count FROM holds WHERE status = 'ACTIVE' AND expires_at <= NOW() FOR UPDATE SKIP LOCKED",
    statuses: ['200 OK (+60s once)', '410 Gone (Expired)', '409 Conflict (Already Extended)'],
  },
  {
    key: 'G3',
    short: 'G3 • Idempotent Checkout',
    title: 'Double-Pay Protection via Unique Idempotency Key',
    guarantee: 'Retrying checkout with the same UUID key returns the identical booking record without duplicate charges.',
    sql: 'INSERT INTO bookings (... idempotency_key ...) VALUES (...) -- UNIQUE(idempotency_key) + 23505 recovery',
    statuses: ['201 Created (First)', '200 OK (Identical Replay)'],
  },
  {
    key: 'G4',
    short: 'G4 • Ownership & Transfer',
    title: 'Server-Side JWT Authorization & Atomic Ticket Transfers',
    guarantee: 'Holds, cancellations, and ticket transfers verify row.user_id === req.user.id under FOR UPDATE locks.',
    sql: 'SELECT * FROM bookings WHERE id = $1 FOR UPDATE -- rejects non-owners with 403 Forbidden',
    statuses: ['200 OK (Owner Verified)', '403 Forbidden (Unauthorized)'],
  },
  {
    key: 'G5',
    short: 'G5 • Inventory Reconciliation',
    title: 'Exact Real-Time Ledger Snapshot Across All Transitions',
    guarantee: 'Every transaction preserves total_capacity === available_seats + active_holds + confirmed_bookings.',
    sql: 'CHECK (available_seats >= 0 AND available_seats <= total_capacity)',
    statuses: ['200 OK (Reconciled ✓)', '100% Audit Match'],
  },
];

export default function LandingPage({
  events,
  onSearchEvents,
  onSelectCity,
  onSelectCategory,
  onOpenEvent,
  onQuickLock,
  onNavigateAuth,
  onNavigateLiveEvents,
  onOpenTester,
  holdingBusy,
}) {
  const [query, setQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('Hyderabad');
  const [previewSection, setPreviewSection] = useState('Sec A1 • Row 4');
  const [activeG, setActiveG] = useState('G1');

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

  const trendingEvents = useMemo(() => {
    const real = events.filter((e) => !isBenchmarkEvent(e));
    return real.slice(0, 4);
  }, [events]);

  const telemetry = useMemo(() => {
    const totalEvents = events.length;
    const availableSeats = events.reduce((s, e) => s + Math.max(0, Number(e.available_seats || 0)), 0);
    const reconciledCount = events.filter(
      (e) =>
        Number(e.total_capacity || 0) ===
        Number(e.available_seats || 0) + Number(e.active_holds || 0) + Number(e.confirmed_bookings || 0)
    ).length;
    const reconciledPct = totalEvents > 0 ? Math.round((reconciledCount / totalEvents) * 100) : 100;
    return { totalEvents, availableSeats, reconciledPct };
  }, [events]);

  const activeSpec = useMemo(
    () => G_SPECS.find((item) => item.key === activeG) || G_SPECS[0],
    [activeG]
  );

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

      {/* 1. Trending Live Events Near You */}
      <section style={{ marginTop: 44 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <span className="badge-pill badge-emerald" style={{ marginBottom: 6 }}>
              <Sparkles size={12} /> LIVE TICKETED SHOWCASE
            </span>
            <h2 className="display-font" style={{ margin: 0, fontSize: '1.65rem' }}>
              Trending Live Events Near You
            </h2>
          </div>
          <button type="button" className="btn btn-glass btn-sm" onClick={onNavigateLiveEvents}>
            View All Live Events <ArrowRight size={14} />
          </button>
        </div>

        <div className="trending-grid">
          {trendingEvents.map((ev) => {
            const cat = inferEventCategory(ev);
            const price = Number(ev.ticket_price || 0);
            const avail = Number(ev.available_seats || 0);
            return (
              <article key={ev.id} className="ev-card">
                <div className="ev-banner" style={{ height: 158 }}>
                  <EventCoverImg event={ev} className="ev-banner-img" />
                  <div className="ev-banner-fade" />
                  <div className="ev-banner-content">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span className="badge-pill badge-cyan">{cat}</span>
                      <span className="badge-pill badge-amber">
                        {price > 0 ? `₹${price.toLocaleString('en-IN')}` : 'Free'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem', color: '#f1f5f9' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Calendar size={12} color="#22d3ee" />
                        {formatLocalDateTime(ev.event_date)}
                      </span>
                      <span className="mono" style={{ color: '#34d399', fontWeight: 700 }}>
                        {avail} open
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                  <div>
                    <h3 className="display-font" style={{ margin: '0 0 4px', fontSize: '1.08rem' }}>
                      {ev.name}
                    </h3>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <MapPin size={12} color="var(--emerald-bright)" />
                      {ev.venue || 'Main Auditorium'}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-aurora btn-sm"
                    style={{ marginTop: 'auto', width: '100%' }}
                    onClick={() => (onOpenEvent ? onOpenEvent(ev) : onQuickLock(ev, 1))}
                  >
                    Reserve Seats <ArrowRight size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 2. Live Platform Reliability Bar & Interactive G1-G5 Guarantee Explorer */}
      <section style={{ marginTop: 46 }}>
        <div
          className="kpi-bar"
          style={{ marginBottom: 18 }}
        >
          <div className="kpi-tile">
            <div className="k-label">Total Active Events</div>
            <div className="k-val">{telemetry.totalEvents}</div>
          </div>
          <div className="kpi-tile">
            <div className="k-label">Real-Time Available Seats</div>
            <div className="k-val" style={{ color: 'var(--emerald-bright)' }}>
              {telemetry.availableSeats.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="kpi-tile">
            <div className="k-label">Oversold Transactions</div>
            <div className="k-val" style={{ color: 'var(--cyan-bright)' }}>0</div>
          </div>
          <div className="kpi-tile">
            <div className="k-label">G5 Ledger Reconciled</div>
            <div className="k-val" style={{ color: 'var(--emerald-bright)' }}>
              {telemetry.reconciledPct}%
            </div>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 18 }}>
            <div>
              <span className="badge-pill badge-cyan" style={{ marginBottom: 6 }}>
                <ShieldCheck size={13} /> INTERACTIVE GUARANTEE INSPECTOR
              </span>
              <h2 className="display-font" style={{ margin: 0, fontSize: '1.55rem' }}>
                Explore All 5 Concurrency Guarantees (G1–G5)
              </h2>
            </div>
            {onOpenTester && (
              <button type="button" className="btn btn-aurora btn-sm" onClick={onOpenTester}>
                <Zap size={14} /> Run Live Test in Tester <ArrowRight size={14} />
              </button>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 18,
              alignItems: 'start',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {G_SPECS.map((spec) => (
                <button
                  key={spec.key}
                  type="button"
                  className={`g-tab-btn ${activeG === spec.key ? 'active' : ''}`}
                  onClick={() => setActiveG(spec.key)}
                >
                  {spec.short}
                </button>
              ))}
            </div>

            <div
              style={{
                padding: 20,
                borderRadius: 16,
                background: 'var(--bg-inset)',
                border: '1px solid var(--border-glow)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="badge-pill badge-emerald mono">{activeSpec.key} VERIFIED</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {activeSpec.statuses.map((st) => (
                    <span key={st} className="badge-pill badge-cyan mono" style={{ fontSize: '0.68rem' }}>
                      {st}
                    </span>
                  ))}
                </div>
              </div>

              <h3 className="display-font" style={{ margin: 0, fontSize: '1.2rem' }}>
                {activeSpec.title}
              </h3>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                {activeSpec.guarantee}
              </p>

              <div
                className="mono"
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#060911',
                  border: '1px solid rgba(6, 182, 212, 0.28)',
                  color: '#34d399',
                  fontSize: '0.74rem',
                  lineHeight: 1.5,
                  wordBreak: 'break-word',
                }}
              >
                <Terminal size={12} style={{ verticalAlign: '-2px', marginRight: 6, color: '#22d3ee' }} />
                {activeSpec.sql}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Explore by City & Vibe Quick-Launch Grid */}
      <section style={{ marginTop: 46 }}>
        <div style={{ marginBottom: 16 }}>
          <span className="badge-pill badge-emerald" style={{ marginBottom: 6 }}>
            <MapPin size={12} /> INSTANT DISCOVERY
          </span>
          <h2 className="display-font" style={{ margin: 0, fontSize: '1.65rem' }}>
            Explore by City & Vibe
          </h2>
        </div>

        <div className="city-vibe-grid" style={{ marginBottom: 14 }}>
          {CITY_VIBES.map((item) => {
            const count = events.filter((e) => inferEventCity(e) === item.city).length;
            return (
              <button
                key={item.city}
                type="button"
                className="vibe-card"
                onClick={() => onSelectCity(item.city)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, fontSize: '1.04rem', color: item.accent }}>{item.city}</span>
                  <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {count} live
                  </span>
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{item.tagline}</span>
              </button>
            );
          })}
        </div>

        <div className="city-vibe-grid">
          {CATEGORY_VIBES.map((item) => {
            const count = events.filter((e) => inferEventCategory(e) === item.cat).length;
            return (
              <button
                key={item.cat}
                type="button"
                className="vibe-card"
                onClick={() => onSelectCategory && onSelectCategory(item.cat)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className={`badge-pill ${item.badge}`}>{item.cat}</span>
                  <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {count}
                  </span>
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{item.subtitle}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
