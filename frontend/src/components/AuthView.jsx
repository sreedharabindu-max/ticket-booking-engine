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
          ? `Welcome to SEATLOCK, ${result.user.name}!`
          : `Welcome back, ${result.user.name}!`
      );
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-box">
        <div className="auth-brand-top">
          <div style={{ fontSize: '1.35rem', marginBottom: '0.2rem', color: 'var(--pink)' }}>
            &#127903;
          </div>
          <div className="brand-wordmark" style={{ fontSize: '1.05rem' }}>
            S E A T L O C K
          </div>
          <div className="auth-subline">EVERY SEAT. EVERY MOMENT.</div>
        </div>

        <h1
          className="serif"
          style={{ textAlign: 'center', margin: '0 0 0.35rem', fontSize: '1.6rem' }}
        >
          {mode === 'login' ? 'Welcome Back' : 'Create Account'}
        </h1>
        <p
          style={{
            textAlign: 'center',
            margin: '0 0 1.4rem',
            fontSize: '0.82rem',
            color: 'var(--text-muted)',
          }}
        >
          {mode === 'login'
            ? 'Sign in with email to manage your holds and bookings.'
            : 'Join SeatLock to reserve limited-capacity seats atomically.'}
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
            <div className="pw-wrap">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="At least 6 characters"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="pw-eye"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-pink btn-full"
            style={{ marginTop: '0.4rem', padding: '0.72rem 1rem' }}
            disabled={submitting}
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <p
          style={{
            textAlign: 'center',
            margin: '1.25rem 0 0',
            fontSize: '0.8rem',
            color: 'var(--text-muted)',
          }}
        >
          {mode === 'login' ? 'New to SEATLOCK? ' : 'Already have an account? '}
          <button
            type="button"
            style={{
              border: 'none',
              background: 'none',
              color: 'var(--pink)',
              fontWeight: 700,
              cursor: 'pointer',
              padding: 0,
              font: 'inherit',
            }}
            onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
          >
            {mode === 'login' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}
