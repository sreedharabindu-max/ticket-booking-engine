import React from 'react';
import { Lock, ShieldCheck } from './Icons';
import { API_URL } from '../api';

export default function Footer({
  onNavigate,
  onOpenHowWorks,
  onOpenTester,
  isAuthenticated,
}) {
  return (
    <footer className="sl-footer">
      <div className="sl-container" style={{ paddingTop: 42, paddingBottom: 28 }}>
        <div className="sl-footer-grid">
          {/* Brand Column */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <span className="sl-brand-icon">
                <Lock size={16} />
              </span>
              <span className="sl-brand-text">
                Seat<span>Lock</span>
              </span>
            </div>
            <p style={{ margin: '0 0 14px', fontSize: '0.86rem', color: 'var(--text-muted)', lineHeight: 1.6, maxWidth: 320 }}>
              Atomic, zero-overselling event ticketing engineered with PostgreSQL row-level locking.
            </p>
            <span className="badge-pill badge-emerald">
              <ShieldCheck size={13} /> All Systems Reconciled • G1–G5 Verified
            </span>
          </div>

          {/* Platform Links */}
          <div>
            <div className="sl-footer-heading">Platform</div>
            <div className="sl-footer-links">
              <button type="button" onClick={() => onNavigate('landing')}>Discover</button>
              <button type="button" onClick={() => onNavigate('events')}>Live Events</button>
              <button type="button" onClick={onOpenHowWorks}>How G1–G5 Works</button>
              <button type="button" onClick={() => onNavigate(isAuthenticated ? 'bookings' : 'auth')}>
                My Bookings
              </button>
              <button type="button" onClick={() => onNavigate(isAuthenticated ? 'organizer' : 'auth')}>
                Organizer Portal
              </button>
              <button type="button" onClick={onOpenTester}>Live Concurrency Tester</button>
            </div>
          </div>

          {/* Architecture & Engine Status */}
          <div>
            <div className="sl-footer-heading">Architecture & Engine</div>
            <div className="sl-footer-links" style={{ cursor: 'default' }}>
              <span>PostgreSQL FOR UPDATE Engine</span>
              <span>120s Hold Sweeper (5s Interval)</span>
              <span>SSE Real-Time Inventory Sync</span>
              <span>Unique Idempotency Checkout</span>
              <span>G4 Owner Transfer & Cancellation</span>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="sl-footer-bottom">
          <span>© 2026 SeatLock. Built with Node.js, PostgreSQL & React.</span>
          <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
            <a
              href={`${API_URL}/api/health`}
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--emerald-bright)', textDecoration: 'none', fontWeight: 600 }}
            >
              API Health
            </a>
            <a
              href="https://github.com/sreedharabindu-max/ticket-booking-engine"
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--cyan-bright)', textDecoration: 'none', fontWeight: 600 }}
            >
              GitHub Repository
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
