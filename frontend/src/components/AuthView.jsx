import { useState } from 'react';
import { api } from '../api';

export default function AuthView({ initialMode = 'login', onAuthSuccess, notify }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
          ? `Account created — welcome, ${result.user.name}!`
          : `Signed in as ${result.user.name}!`
      );
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <div className="auth-left">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.5rem' }}>
            <div className="brand-cube" style={{ background: 'rgba(255,255,255,0.18)' }}>
              SL
            </div>
            <strong style={{ fontSize: '1.1rem', letterSpacing: '0.04em' }}>SEATLOCK</strong>
          </div>
          <h1 style={{ margin: '0 0 0.75rem', fontSize: '2rem', lineHeight: 1.12 }}>
            Precision Seat Inventory. Zero Overselling.
          </h1>
          <p style={{ margin: 0, opacity: 0.88, fontSize: '0.9rem', lineHeight: 1.6 }}>
            Built on raw PostgreSQL row locks, 120-second self-releasing holds, and
            idempotent checkout confirmation.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.82rem' }}>
          <div>&#10003; Atomic conditional seat deduction (G1)</div>
          <div>&#10003; Self-releasing holds via SKIP LOCKED (G2)</div>
          <div>&#10003; Idempotent confirmation keys &amp; owner locks (G3-G4)</div>
          <div>&#10003; Live SSE stream &amp; exact book reconciliation (G5)</div>
        </div>
      </div>

      <div className="auth-right">
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.35rem' }}>
          <button
            type="button"
            className={`chip-btn ${mode === 'login' ? 'active' : ''}`}
            style={{ flex: 1, padding: '0.55rem' }}
            onClick={() => setMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`chip-btn ${mode === 'signup' ? 'active' : ''}`}
            style={{ flex: 1, padding: '0.55rem' }}
            onClick={() => setMode('signup')}
          >
            Create Account
          </button>
        </div>

        <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.4rem' }}>
          {mode === 'login' ? 'Sign in to Workspace' : 'Create SeatLock Account'}
        </h2>
        <p style={{ margin: '0 0 1.25rem', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          Access the Live Marketplace, Zone Ticket Studio, and Stress Lab.
        </p>

        <form onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <div className="form-group">
              <label htmlFor="auth-name">Full Name</label>
              <input
                id="auth-name"
                type="text"
                placeholder="Bindu Sreedhara"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email">Email</label>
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
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="At least 6 characters"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ flex: 1 }}
                required
              />
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '0.45rem 0.75rem', fontSize: '0.78rem' }}
                onClick={() => setShowPassword((s) => !s)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-cobalt btn-full" disabled={submitting}>
            {submitting
              ? 'Connecting...'
              : mode === 'login'
                ? 'Enter Workspace'
                : 'Create Account & Enter'}
          </button>
        </form>
      </div>
    </div>
  );
}
