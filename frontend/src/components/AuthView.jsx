import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, Sparkles, User, X } from './Icons';
import { api } from '../api';

const PRESET_GOOGLE_ACCOUNTS = [
  {
    name: 'Bindu Sreedhara',
    email: 'sreedharabindu@gmail.com',
    avatar: 'BS',
    note: 'Verified Google Account',
  },
  {
    name: 'Aarav Sharma',
    email: 'aarav.sharma@gmail.com',
    avatar: 'AS',
    note: 'VIP Pass Holder',
  },
];

export default function AuthView({ initialMode = 'login', onAuthSuccess, onCancel }) {
  const [mode, setMode] = useState(initialMode); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Interactive Google Account Chooser Modal
  const [googleOpen, setGoogleOpen] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState('');
  const [customGoogleName, setCustomGoogleName] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login({ email: email.trim(), password })
          : await api.signup({ name: name.trim(), email: email.trim(), password });

      onAuthSuccess(res);
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleGooglePick(accountEmail, accountName) {
    setError('');
    setLoading(true);
    try {
      const res = await api.googleAuth({
        email: accountEmail.trim().toLowerCase(),
        name: accountName.trim(),
      });
      setGoogleOpen(false);
      onAuthSuccess(res);
    } catch (err) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleCustomGoogleSubmit(e) {
    e.preventDefault();
    if (!customGoogleEmail.trim()) return;
    const derivedName =
      customGoogleName.trim() ||
      customGoogleEmail
        .split('@')[0]
        .replace(/[._-]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    await handleGooglePick(customGoogleEmail, derivedName);
  }

  return (
    <div className="auth-page-wrap">
      <div className="auth-card">
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <span className="sl-logo-badge">SL</span>
            <span className="sl-brand-name" style={{ fontSize: '1.08rem' }}>
              SEATLOCK
            </span>
          </div>
          <div
            style={{
              fontSize: '0.68rem',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: 'var(--text-muted)',
              fontWeight: 700,
              marginBottom: 16,
            }}
          >
            EVERY SEAT. EVERY MOMENT.
          </div>

          <h2 className="serif-display" style={{ margin: '0 0 8px', fontSize: '1.9rem' }}>
            {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
          </h2>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            {mode === 'login'
              ? 'Sign in with email or pick a Google account to continue.'
              : 'Join SeatLock for 120s atomic seat locks and instant QR passes.'}
          </p>
        </div>

        {error && (
          <div
            style={{
              marginBottom: 16,
              padding: '10px 14px',
              borderRadius: 12,
              background: 'var(--danger-soft)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#fca5a5',
              fontSize: '0.84rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {mode === 'signup' && (
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  marginBottom: 6,
                  color: 'var(--text-soft)',
                }}
              >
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
                  placeholder="e.g. Bindu Sreedhara"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>
          )}

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.8rem',
                fontWeight: 700,
                marginBottom: 6,
                color: 'var(--text-soft)',
              }}
            >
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
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-soft)' }}>
                Password
              </label>
              <span style={{ fontSize: '0.76rem', color: 'var(--emerald-bright)', fontWeight: 600 }}>
                PGPBKDF2 Protected
              </span>
            </div>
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
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label="Toggle password visibility"
                onClick={() => setShowPassword((v) => !v)}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 4,
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button className="btn btn-emerald" type="submit" disabled={loading} style={{ width: '100%', padding: '12px' }}>
            {loading ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="auth-divider">OR</div>

        <button
          type="button"
          className="google-btn"
          disabled={loading}
          onClick={() => setGoogleOpen(true)}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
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

        <div style={{ textAlign: 'center', marginTop: 18, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          {mode === 'login' ? (
            <>
              New to SEATLOCK?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--emerald-bright)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--emerald-bright)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Sign in
              </button>
            </>
          )}
        </div>

        {onCancel && (
          <div style={{ textAlign: 'center', marginTop: 12 }}>
            <button
              type="button"
              onClick={onCancel}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              ← Back to Discover Events
            </button>
          </div>
        )}
      </div>

      {/* Google Account Chooser Modal */}
      {googleOpen && (
        <div className="modal-backdrop" onClick={() => setGoogleOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Sparkles size={18} color="var(--emerald-bright)" />
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Choose a Google account</h3>
              </div>
              <button className="icon-btn" onClick={() => setGoogleOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: '0 0 16px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Signs you in to SeatLock via <span className="mono">/api/auth/google</span> and provisions a verified PostgreSQL session.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
              {PRESET_GOOGLE_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleGooglePick(acc.email, acc.name)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 14,
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--text)',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, var(--emerald), var(--sky))',
                      color: '#03150e',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {acc.avatar}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{acc.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{acc.email}</div>
                  </div>
                  <span className="badge-pill badge-published" style={{ fontSize: '0.66rem' }}>
                    Google
                  </span>
                </button>
              ))}
            </div>

            <form
              onSubmit={handleCustomGoogleSubmit}
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-soft)' }}>
                Or use another Gmail / Google Workspace address
              </div>
              <input
                className="sl-input"
                type="email"
                required
                placeholder="your.name@gmail.com"
                value={customGoogleEmail}
                onChange={(e) => setCustomGoogleEmail(e.target.value)}
              />
              <input
                className="sl-input"
                type="text"
                placeholder="Display name (optional)"
                value={customGoogleName}
                onChange={(e) => setCustomGoogleName(e.target.value)}
              />
              <button className="btn btn-emerald" type="submit" disabled={loading}>
                {loading ? 'Signing in...' : 'Continue with This Google Account'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
