import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, QrCode, ShieldCheck, Sparkles, User, X } from './Icons';
import { api } from '../api';

const GOOGLE_PRESETS = [
  { name: 'Bindu Sreedhara', email: 'sreedharabindu@gmail.com', badge: 'BS' },
  { name: 'Alex Johnson', email: 'alex.johnson@gmail.com', badge: 'AJ' },
];

export default function AuthPage({ initialTab = 'login', onAuthSuccess, onBackLanding }) {
  const [tab, setTab] = useState(initialTab); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [googleChooserOpen, setGoogleChooserOpen] = useState(false);
  const [customEmail, setCustomEmail] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        tab === 'login'
          ? await api.login({ email: email.trim(), password })
          : await api.signup({ name: name.trim(), email: email.trim(), password });
      onAuthSuccess(res);
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  async function loginWithGoogle(googleEmail, googleName) {
    setError('');
    setLoading(true);
    try {
      const res = await api.googleAuth({
        email: googleEmail.trim().toLowerCase(),
        name: googleName.trim(),
      });
      setGoogleChooserOpen(false);
      onAuthSuccess(res);
    } catch (err) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ padding: '0 20px 40px' }}>
      <div className="auth-split">
        {/* Left Visual Showcase Panel (Holographic Ticket + G1-G5 Guarantee Badges) */}
        <div className="auth-left">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="sl-brand-icon">
                <Lock size={16} />
              </span>
              <span className="sl-brand-text">
                Seat<span>Lock</span>
              </span>
            </div>
            <span className="badge-pill badge-cyan mono">LIVE ENGINE</span>
          </div>

          {/* Floating Holographic VIP Concert Ticket Card */}
          <div className="holo-ticket">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
              <div>
                <div
                  className="mono"
                  style={{ fontSize: '0.68rem', letterSpacing: '0.14em', color: 'var(--cyan-bright)', marginBottom: 6 }}
                >
                  HOLOGRAPHIC PASS
                </div>
                <div className="display-font" style={{ fontSize: '1.45rem', fontWeight: 700, lineHeight: 1.15 }}>
                  VIP CONCERT
                  <br />
                  TICKET
                </div>
                <div
                  className="mono"
                  style={{
                    marginTop: 12,
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    color: '#ecfdf5',
                    background: 'rgba(9,13,22,0.45)',
                    display: 'inline-block',
                    padding: '4px 10px',
                    borderRadius: 8,
                  }}
                >
                  SEAT A4 & A5
                </div>
              </div>

              <div
                style={{
                  background: '#ffffff',
                  padding: 8,
                  borderRadius: 12,
                  color: '#090d16',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <QrCode size={62} />
                <span className="mono" style={{ fontSize: '0.6rem', fontWeight: 800, marginTop: 2 }}>
                  G3 VERIFIED
                </span>
              </div>
            </div>
          </div>

          {/* G1-G5 Zero-Overselling Trust Guarantee Box */}
          <div
            style={{
              background: 'var(--bg-inset)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              borderRadius: 18,
              padding: 18,
              textAlign: 'center',
            }}
          >
            <div className="g-badge-row">
              {['G1', 'G2', 'G3', 'G4', 'G5'].map((g) => (
                <span key={g} className="g-hex">
                  {g}
                </span>
              ))}
            </div>
            <div className="display-font" style={{ fontWeight: 700, fontSize: '1rem', letterSpacing: '0.04em' }}>
              ZERO-OVERSELLING TRUST GUARANTEE
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--emerald-bright)', marginTop: 4 }}>
              <ShieldCheck size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              PostgreSQL Row Locks • 120s TTL Hold • Exact Reconciliation
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="auth-right">
          {/* Segmented Sign In / Create Account Tabs */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              borderBottom: '1px solid var(--border)',
              marginBottom: 24,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              style={{
                padding: '12px 0',
                background: 'none',
                border: 'none',
                borderBottom: tab === 'login' ? '2px solid var(--emerald-bright)' : '2px solid transparent',
                color: tab === 'login' ? 'var(--emerald-bright)' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: 'pointer',
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setError('');
              }}
              style={{
                padding: '12px 0',
                background: 'none',
                border: 'none',
                borderBottom: tab === 'signup' ? '2px solid var(--emerald-bright)' : '2px solid transparent',
                color: tab === 'signup' ? 'var(--emerald-bright)' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: 'pointer',
              }}
            >
              Create Account
            </button>
          </div>

          <h2 className="display-font" style={{ margin: '0 0 6px', fontSize: '1.65rem' }}>
            {tab === 'login' ? 'Access Your SeatLock Hub' : 'Create Your SeatLock Account'}
          </h2>
          <p style={{ margin: '0 0 20px', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            {tab === 'login'
              ? 'Sign in to hold seats for 120s, confirm bookings, and manage QR passes.'
              : 'Instant account provisioning backed by PostgreSQL & JWT.'}
          </p>

          {error && (
            <div
              style={{
                marginBottom: 14,
                padding: '10px 14px',
                borderRadius: 12,
                background: 'var(--danger-soft)',
                border: '1px solid rgba(239,68,68,0.4)',
                color: '#fca5a5',
                fontSize: '0.84rem',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {tab === 'signup' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: 6 }}>
                  Full Name
                </label>
                <div style={{ position: 'relative' }}>
                  <User
                    size={16}
                    style={{
                      position: 'absolute',
                      left: 13,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    className="sl-input"
                    style={{ paddingLeft: 38 }}
                    type="text"
                    required
                    placeholder="Alex Johnson"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: 6 }}>
                Email Address
              </label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 13,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  className="sl-input"
                  style={{ paddingLeft: 38 }}
                  type="email"
                  required
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: 6 }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 13,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  className="sl-input"
                  style={{ paddingLeft: 38, paddingRight: 40 }}
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-aurora"
              disabled={loading}
              style={{ width: '100%', padding: '12px', marginTop: 4 }}
            >
              {loading ? 'Authenticating...' : tab === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              margin: '18px 0',
              fontSize: '0.78rem',
              color: 'var(--text-muted)',
            }}
          >
            <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            Or sign in with
            <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          </div>

          <button
            type="button"
            className="btn btn-glass"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => setGoogleChooserOpen(true)}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.24 1.27-.96 2.34-2.04 3.06l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.47 0-.72-.06-1.41-.19-2.05H12z"
              />
              <path
                fill="#34A853"
                d="M12 22c2.75 0 5.06-.91 6.75-2.48l-3.3-2.56c-.91.61-2.08.97-3.45.97-2.65 0-4.9-1.79-5.71-4.2H2.89v2.64C4.57 19.71 8.01 22 12 22z"
              />
              <path
                fill="#FBBC05"
                d="M6.29 13.73A5.98 5.98 0 0 1 5.97 12c0-.6.11-1.18.32-1.73V7.63H2.89A9.97 9.97 0 0 0 2 12c0 1.61.39 3.14 1.07 4.49l3.22-2.76z"
              />
              <path
                fill="#4285F4"
                d="M12 6.07c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.04 14.74 2 12 2 8.01 2 4.57 4.29 2.89 7.63l3.4 2.64c.81-2.41 3.06-4.2 5.71-4.2z"
              />
            </svg>
            Continue with Google
          </button>

          {onBackLanding && (
            <button
              type="button"
              onClick={onBackLanding}
              style={{
                marginTop: 18,
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              ← Back to Landing Page
            </button>
          )}
        </div>
      </div>

      {/* Google Account Chooser Modal */}
      {googleChooserOpen && (
        <div className="modal-backdrop" onClick={() => setGoogleChooserOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 430 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={17} color="var(--emerald-bright)" />
                <h3 style={{ margin: 0, fontSize: '1.08rem' }}>Continue with Google</h3>
              </div>
              <button type="button" className="icon-btn" onClick={() => setGoogleChooserOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              {GOOGLE_PRESETS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => loginWithGoogle(acc.email, acc.name)}
                  className="glass-panel"
                  style={{
                    padding: '12px 14px',
                    borderRadius: 14,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    cursor: 'pointer',
                    color: 'var(--text)',
                    textAlign: 'left',
                  }}
                >
                  <span
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, var(--emerald), var(--cyan))',
                      color: '#031510',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {acc.badge}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{acc.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{acc.email}</div>
                  </div>
                  <span className="badge-pill badge-emerald">Select</span>
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customEmail.trim()) return;
                const derived = customEmail.split('@')[0].replace(/[._-]/g, ' ');
                loginWithGoogle(customEmail, derived);
              }}
              style={{ display: 'flex', gap: 8 }}
            >
              <input
                className="sl-input"
                type="email"
                required
                placeholder="Or enter any Gmail address..."
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
              />
              <button type="submit" className="btn btn-aurora btn-sm" disabled={loading}>
                Go
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
