import { useEffect, useState } from 'react';
import { formatMmSs, getRemainingMs } from './CountdownTimer';

export default function ActiveHoldModal({
  hold,
  eventName,
  idempotencyKey,
  onConfirm,
  onCancel,
  onExtend,
  onClose,
}) {
  const [remainingMs, setRemainingMs] = useState(() => getRemainingMs(hold.expires_at));
  const [busyAction, setBusyAction] = useState(null);

  useEffect(() => {
    const tick = () => setRemainingMs(getRemainingMs(hold.expires_at));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [hold.expires_at]);

  const isExpired = remainingMs <= 0;
  const isUrgent = !isExpired && remainingMs <= 30000;
  const maxTtlMs = (hold.extended_count || 0) > 0 ? 180000 : 120000;
  const progress = Math.max(0, Math.min(1, remainingMs / maxTtlMs));
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);
  const canExtend = !isExpired && (hold.extended_count || 0) === 0;

  const handleConfirm = async () => {
    setBusyAction('confirm');
    try {
      await onConfirm(hold, idempotencyKey);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancel = async () => {
    setBusyAction('cancel');
    try {
      await onCancel(hold.id);
    } finally {
      setBusyAction(null);
    }
  };

  const handleExtend = async () => {
    setBusyAction('extend');
    try {
      await onExtend(hold.id);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h3>Active Seat Hold</h3>
            <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              {eventName || 'Selected Event'} &middot;{' '}
              <strong>
                {hold.seats_count} {hold.seats_count === 1 ? 'seat' : 'seats'}
              </strong>
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.35rem 0.65rem' }}
            onClick={onClose}
          >
            Minimize
          </button>
        </div>

        <div className={`countdown-box ${isExpired ? 'expired' : isUrgent ? 'urgent' : ''}`}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
              {isExpired ? 'Hold Expired' : isUrgent ? 'Expiring Soon!' : 'Time Remaining'}
            </div>
            <div style={{ fontSize: '0.8rem' }}>
              {isExpired
                ? 'Seats are automatically released back to inventory.'
                : (hold.extended_count || 0) > 0
                  ? 'Extended +1m (final window).'
                  : 'Confirm before the timer reaches 00:00.'}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <svg width="54" height="54" viewBox="0 0 54 54" aria-hidden="true">
              <circle
                cx="27"
                cy="27"
                r={radius}
                fill="none"
                stroke="rgba(0,0,0,0.1)"
                strokeWidth="5"
              />
              <circle
                cx="27"
                cy="27"
                r={radius}
                fill="none"
                stroke={isExpired || isUrgent ? '#e11d48' : '#d97706'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                transform="rotate(-90 27 27)"
                style={{ transition: 'stroke-dashoffset 0.5s linear' }}
              />
            </svg>
            <div className="countdown-time">{formatMmSs(remainingMs)}</div>
          </div>
        </div>

        <div className="idempotency-note">
          <strong>Idempotency Key:</strong> <code>{idempotencyKey}</code>
        </div>

        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-danger-soft"
            style={{ flex: 1 }}
            onClick={handleCancel}
            disabled={busyAction !== null || isExpired}
          >
            {busyAction === 'cancel' ? 'Cancelling...' : 'Cancel Hold'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ flex: 1 }}
            onClick={handleExtend}
            disabled={busyAction !== null || !canExtend}
            title={
              (hold.extended_count || 0) >= 1
                ? 'Already extended once'
                : 'Extend hold once by +1 minute'
            }
          >
            {busyAction === 'extend'
              ? 'Extending...'
              : (hold.extended_count || 0) >= 1
                ? 'Extended'
                : '+1m Extend'}
          </button>
          <button
            type="button"
            className="btn btn-emerald"
            style={{ flex: 1 }}
            onClick={handleConfirm}
            disabled={busyAction !== null || isExpired}
          >
            {busyAction === 'confirm' ? 'Confirming...' : 'Confirm Booking'}
          </button>
        </div>
      </div>
    </div>
  );
}
