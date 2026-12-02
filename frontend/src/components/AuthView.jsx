import { useState } from 'react';
import { api } from '../api';

export default function AuthView({ onAuthSuccess, notify }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result =
        mode === 'signup'
          ? await api.signup({ name, email, password })
          : await api.login({ email, password });

      onAuthSuccess(result.token, result.user);
      notify(
        'success',
        mode === 'signup'
          ? `Welcome to SeatLock, ${result.user.name}!`
          : `Welcome back, ${result.user.name}!`
      );
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-hero">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div className="brand-logo-box" style={{ width: '32px', height: '32px', fontSize: '0.82rem' }}>
              SL
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem', letterSpacing: '-0.02em' }}>
                SeatLock
              </div>
              <div style={{ fontSize: '0.68rem', opacity: 0.85 }}>
                Lock Seats. Zero Oversell.
              </div>
            </div>
          </div>

          <h1>{mode === 'login' ? 'Sign in to SeatLock' : 'Join SeatLock'}</h1>
          <p>
            Reserve concerts, tech workshops, campus fests, festivals &amp; sports with
            atomic PostgreSQL seat locks.
          </p>
        </div>

        <div className="auth-body">
          <div className="auth-toggle">
            <button
              type="button"
              className={mode === 'login' ? 'active' : ''}
              onClick={() => setMode('login')}
            >
              Log In
            </button>
            <button
              type="button"
              className={mode === 'signup' ? 'active' : ''}
              onClick={() => setMode('signup')}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <div className="form-group">
                <label htmlFor="auth-name">Full Name</label>
                <input
                  id="auth-name"
                  type="text"
                  placeholder="Talari Bindu"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="auth-email">Email Address</label>
              <input
                id="auth-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                placeholder="At least 6 characters"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Log In & Explore Events'
                  : 'Create Account & Explore'}
            </button>
          </form>

          <p
            style={{
              margin: '1rem 0 0',
              fontSize: '0.73rem',
              color: 'var(--text-muted)',
              textAlign: 'center',
              lineHeight: 1.4,
            }}
          >
            SeatLock protects every seat with PostgreSQL row locks &amp; idempotent booking
            keys.
          </p>
        </div>
      </div>
    </div>
  );
}
