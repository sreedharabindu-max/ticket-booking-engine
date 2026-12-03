import React, { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, QrCode, RefreshCw, ShieldCheck, Tag, X, Zap } from './Icons';
import CountdownTimer from './CountdownTimer';
import EventCoverImg from './EventCoverImg';

const PAYMENT_METHODS = [
  { id: 'instant', label: 'Instant Lock', icon: Zap },
  { id: 'upi', label: 'UPI / QR', icon: QrCode },
  { id: 'card', label: 'Card', icon: CreditCard },
];

export default function ActiveHoldModal({
  hold,
  onConfirm,
  onSimulateRetry,
  onCancel,
  onExtend,
  onExpire,
  onDismiss,
  busyAction,
  confirmError,
  idempotencyProof,
}) {
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoMsg, setPromoMsg] = useState('');

  const unitPrice = Math.max(0, Number(hold?.ticket_price ?? 0));
  const seats = Math.max(1, Number(hold?.seats_count ?? 1));
  const subtotal = unitPrice * seats;
  const bookingFee = subtotal > 0 ? 40 : 0;

  // Run useMemo unconditionally BEFORE early return
  const discount = useMemo(() => {
    const code = appliedPromo.toUpperCase();
    if (code === 'SEATLOCK20') return Math.round(subtotal * 0.2);
    if (code === 'FIRST100') return Math.min(subtotal, 100);
    if (code === 'SEAT10') return Math.round(subtotal * 0.1);
    return 0;
  }, [appliedPromo, subtotal]);

  if (!hold) return null;

  const isExpired = secondsLeft <= 0 || hold?.status === 'EXPIRED';
  const extendedCount = Number(hold?.extended_count ?? 0);
  const canExtend = !isExpired && extendedCount === 0 && secondsLeft > 0 && secondsLeft < 30;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, secondsLeft / 120));
  const strokeDashoffset = circumference * (1 - progress);
  const totalPayable = Math.max(0, subtotal + bookingFee - discount);
  const idempotencyKey = hold?.idempotency_key || 'generated-uuid';

  function handleApplyPromo(e) {
    e.preventDefault();
    const cleaned = promoInput.trim().toUpperCase();
    if (cleaned === 'SEATLOCK20' || cleaned === 'FIRST100' || cleaned === 'SEAT10') {
      setAppliedPromo(cleaned);
      setPromoMsg(`${cleaned} applied!`);
    } else {
      setAppliedPromo('');
      setPromoMsg('Try SEATLOCK20 (20% off) or FIRST100 (₹100 off)');
    }
  }

  return (
    <div className="modal-backdrop">
      <div
        className="modal-card"
        style={{
          maxWidth: 480,
          background: 'var(--modal-bg)',
          borderColor: isExpired ? 'rgba(239, 68, 68, 0.5)' : 'rgba(16, 185, 129, 0.45)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span
            className="display-font"
            style={{
              color: isExpired ? '#f87171' : 'var(--emerald-bright)',
              fontWeight: 700,
              fontSize: '1.05rem',
              letterSpacing: '0.08em',
            }}
          >
            {isExpired ? 'HOLD EXPIRED (00:00)' : 'ACTIVE HOLD CHECKOUT'}
          </span>
          <button type="button" className="icon-btn" onClick={onDismiss} aria-label="Dismiss modal">
            <X size={16} />
          </button>
        </div>

        {/* Live 120s MM:SS Countdown Ring (G2) */}
        <div style={{ textAlign: 'center', marginBottom: 14 }}>
          <div style={{ position: 'relative', width: 104, height: 104, margin: '0 auto 10px' }}>
            <svg width="104" height="104" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx="52" cy="52" r={radius} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="7" />
              <circle
                cx="52"
                cy="52"
                r={radius}
                fill="none"
                stroke={isExpired ? '#ef4444' : secondsLeft < 25 ? '#f59e0b' : '#10b981'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 0.5s ease' }}
              />
            </svg>
            <div
              className="mono"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.3rem',
                fontWeight: 800,
                color: isExpired ? '#f87171' : 'var(--text)',
              }}
            >
              <CountdownTimer
                expiresAt={hold?.expires_at}
                onTick={setSecondsLeft}
                onExpire={onExpire}
              />
            </div>
          </div>

          {canExtend && onExtend ? (
            <button
              type="button"
              className="chip-pill active"
              disabled={busyAction !== null}
              onClick={() => onExtend(hold)}
              style={{ borderColor: 'rgba(6, 182, 212, 0.5)', color: 'var(--cyan-bright)' }}
            >
              <RefreshCw size={12} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              {busyAction === 'extend' ? 'Extending...' : 'Extend Hold (+60s)'}
            </button>
          ) : isExpired ? (
            <div style={{ fontSize: '0.78rem', color: '#fca5a5', fontWeight: 600 }}>
              120s hold expired — seats returned cleanly to public availability.
            </div>
          ) : extendedCount >= 1 ? (
            <div style={{ fontSize: '0.75rem', color: 'var(--emerald-bright)', fontWeight: 600 }}>
              One-time +60s extension applied (max limit reached).
            </div>
          ) : (
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              One-time Extend Hold (+60s) unlocks under 00:30 remaining.
            </div>
          )}
        </div>

        {/* Event & Seat Count Summary */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 12,
            background: 'var(--bg-inset)',
            border: '1px solid var(--border)',
            marginBottom: 12,
            fontSize: '0.84rem',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <EventCoverImg
            event={hold}
            className="modal-cover-thumb"
            style={{ width: 68, height: 50 }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700 }}>{hold?.event_name || `Event #${hold?.event_id ?? ''}`}</div>
            <div style={{ color: 'var(--cyan-bright)', marginTop: 2 }}>
              {seats} Seat{seats > 1 ? 's' : ''} Locked
              {Array.isArray(hold?.seat_labels) && hold.seat_labels.length > 0
                ? ` (${hold.seat_labels.join(', ')})`
                : ''}
            </div>
          </div>
        </div>

        {/* Payment Method Selector */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-soft)', marginBottom: 6 }}>
            Payment Method
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {PAYMENT_METHODS.map((pm) => {
              const Icon = pm.icon;
              const active = paymentMethod === pm.id;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  style={{
                    padding: '9px 6px',
                    borderRadius: 11,
                    border: active ? '1px solid var(--emerald)' : '1px solid var(--border)',
                    background: active ? 'rgba(16, 185, 129, 0.16)' : 'var(--bg-inset)',
                    color: active ? 'var(--emerald-bright)' : 'var(--text-soft)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 5,
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={15} />
                  <span>{pm.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Promo Code Input */}
        <form onSubmit={handleApplyPromo} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Tag
              size={14}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              className="sl-input"
              style={{ paddingLeft: 34, paddingTop: 8, paddingBottom: 8, fontSize: '0.82rem' }}
              type="text"
              placeholder="Promo code (SEATLOCK20 or FIRST100)"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-glass btn-sm">
            Apply
          </button>
        </form>
        {promoMsg && (
          <div style={{ fontSize: '0.76rem', color: appliedPromo ? 'var(--emerald-bright)' : 'var(--amber)', marginBottom: 10 }}>
            {promoMsg}
          </div>
        )}

        {/* Itemized Checkout Summary */}
        <div
          style={{
            padding: 12,
            borderRadius: 14,
            background: 'var(--bg-inset)',
            border: '1px solid var(--border)',
            marginBottom: 10,
            fontSize: '0.83rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, color: 'var(--text-soft)' }}>
            <span>
              Unit Price ({unitPrice > 0 ? `₹${unitPrice.toLocaleString('en-IN')}` : 'Free'}) × {seats}
            </span>
            <span className="mono">{subtotal > 0 ? `₹${subtotal.toLocaleString('en-IN')}` : 'Free'}</span>
          </div>
          {bookingFee > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, color: 'var(--text-muted)' }}>
              <span>Booking & Platform Fee</span>
              <span className="mono">₹{bookingFee}</span>
            </div>
          )}
          {discount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, color: 'var(--emerald-bright)' }}>
              <span>Promo ({appliedPromo})</span>
              <span className="mono">-₹{discount.toLocaleString('en-IN')}</span>
            </div>
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              paddingTop: 7,
              borderTop: '1px solid var(--border)',
              fontWeight: 800,
              fontSize: '0.98rem',
            }}
          >
            <span>Total Payable ({paymentMethod.toUpperCase()})</span>
            <span className="mono" style={{ color: 'var(--emerald-bright)' }}>
              {totalPayable > 0 ? `₹${totalPayable.toLocaleString('en-IN')}` : 'Free'}
            </span>
          </div>
        </div>

        {/* Active Idempotency Key Readout (G3) */}
        <div
          className="mono"
          style={{
            padding: '7px 10px',
            borderRadius: 10,
            background: 'rgba(6, 182, 212, 0.08)',
            border: '1px solid rgba(6, 182, 212, 0.25)',
            fontSize: '0.68rem',
            color: 'var(--text-muted)',
            marginBottom: 10,
            wordBreak: 'break-all',
          }}
        >
          idempotency_key: <span style={{ color: 'var(--cyan-bright)' }}>{idempotencyKey}</span>
        </div>

        {idempotencyProof && (
          <div
            style={{
              marginBottom: 10,
              padding: '9px 12px',
              borderRadius: 12,
              background: 'var(--emerald-soft)',
              border: '1px solid rgba(16, 185, 129, 0.45)',
              fontSize: '0.78rem',
              color: 'var(--emerald-bright)',
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 2 }}>
              <ShieldCheck size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              G3 Passed: Double Retry Returned Identical Booking!
            </div>
            <div className="mono" style={{ fontSize: '0.7rem' }}>
              Booking ID: {idempotencyProof.bookingId} (Attempt 1 === Attempt 2)
            </div>
          </div>
        )}

        {confirmError && (
          <div
            role="alert"
            style={{
              marginBottom: 10,
              padding: '9px 12px',
              borderRadius: 10,
              background: 'var(--danger-soft)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              color: '#fca5a5',
              fontSize: '0.82rem',
            }}
          >
            {confirmError}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            className="btn btn-aurora"
            disabled={isExpired || busyAction !== null}
            onClick={() => onConfirm && onConfirm(hold, idempotencyKey)}
          >
            <CheckCircle2 size={16} />
            {busyAction === 'confirm'
              ? 'Processing Payment...'
              : isExpired
              ? 'Hold Expired — Re-Lock Seats'
              : totalPayable > 0
              ? `Pay & Confirm Booking (₹${totalPayable.toLocaleString('en-IN')})`
              : 'Pay & Confirm Booking (Free)'}
          </button>

          <button
            type="button"
            className="btn btn-glass"
            disabled={isExpired || busyAction !== null}
            onClick={() => onSimulateRetry && onSimulateRetry(hold, idempotencyKey)}
          >
            {busyAction === 'retry'
              ? 'Sending Simultaneous Retry...'
              : 'Simulate Network Retry (Same Key)'}
          </button>

          <button
            type="button"
            className="btn btn-danger-glass btn-sm"
            disabled={busyAction !== null}
            onClick={() => onCancel && onCancel(hold)}
          >
            {busyAction === 'cancel' ? 'Releasing...' : 'Release Hold'}
          </button>
        </div>
      </div>
    </div>
  );
}
