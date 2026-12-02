import React, { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, QrCode, RefreshCw, ShieldCheck, Tag, Wallet, X } from './Icons';
import CountdownTimer from './CountdownTimer';

const PAYMENT_METHODS = [
  { id: 'upi', label: 'UPI Instant / QR', icon: QrCode },
  { id: 'card', label: 'Credit / Debit Card', icon: CreditCard },
  { id: 'wallet', label: 'SeatLock Wallet', icon: Wallet },
];

export default function ActiveHoldModal({
  hold,
  onConfirm,
  onCancel,
  onExtend,
  onDismiss,
  busyAction,
  confirmError,
}) {
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');

  if (!hold) return null;

  const isExpired = secondsLeft <= 0 || hold.status === 'EXPIRED';
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const progress = Math.max(0, Math.min(1, secondsLeft / 120));
  const strokeDashoffset = ringCircumference * (1 - progress);

  const unitPrice = Number(hold.ticket_price || 0);
  const seats = Number(hold.seats_count || 1);
  const subtotal = unitPrice * seats;

  const discountPct = useMemo(() => {
    const code = appliedPromo.trim().toUpperCase();
    if (code === 'SEAT10') return 10;
    if (code === 'VIP20') return 20;
    return 0;
  }, [appliedPromo]);

  const discountAmount = Math.round((subtotal * discountPct) / 100);
  const finalTotal = Math.max(0, subtotal - discountAmount);

  function applyPromo(e) {
    e.preventDefault();
    const cleaned = promoCode.trim().toUpperCase();
    if (cleaned === 'SEAT10' || cleaned === 'VIP20') {
      setAppliedPromo(cleaned);
    } else {
      setAppliedPromo('');
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 520 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className="badge-pill badge-amber">
            <ShieldCheck size={13} /> ATOMIC 120S CHECKOUT LOCK
          </span>
          <button type="button" className="icon-btn" onClick={onDismiss} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {/* Countdown Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            padding: 16,
            borderRadius: 16,
            background: 'var(--bg-input)',
            border: '1px solid var(--border)',
            marginBottom: 16,
          }}
        >
          <div style={{ position: 'relative', width: 92, height: 92, flexShrink: 0 }}>
            <svg width="92" height="92" style={{ transform: 'rotate(-90deg)' }}>
              <circle
                cx="46"
                cy="46"
                r={ringRadius}
                fill="none"
                stroke="rgba(148,163,184,0.2)"
                strokeWidth="7"
              />
              <circle
                cx="46"
                cy="46"
                r={ringRadius}
                fill="none"
                stroke={secondsLeft < 25 ? '#ef4444' : '#10b981'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 0.5s ease' }}
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '0.96rem',
              }}
            >
              <CountdownTimer expiresAt={hold.expires_at} onTick={setSecondsLeft} />
            </div>
          </div>

          <div style={{ flex: 1 }}>
            <h3 className="serif-display" style={{ margin: '0 0 4px', fontSize: '1.25rem' }}>
              {hold.event_name || `Event #${hold.event_id}`}
            </h3>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 4 }}>
              Holding <strong style={{ color: 'var(--text)' }}>{seats} seat{seats > 1 ? 's' : ''}</strong> • Ref{' '}
              <span className="mono">#{hold.id}</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--emerald-bright)' }}>
              {isExpired ? 'Hold window elapsed' : 'Protected by G1 Row-Level Lock & G3 Idempotency'}
            </div>
          </div>
        </div>

        {/* Payment Method Selector */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-soft)', marginBottom: 8 }}>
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
                    padding: '10px 8px',
                    borderRadius: 12,
                    border: active ? '1px solid var(--emerald)' : '1px solid var(--border)',
                    background: active ? 'var(--emerald-soft)' : 'var(--bg-input)',
                    color: active ? 'var(--emerald-bright)' : 'var(--text-soft)',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={16} />
                  <span>{pm.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Promo Code & Price Breakdown */}
        <form onSubmit={applyPromo} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Tag
              size={14}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              className="sl-input"
              style={{ paddingLeft: 34, paddingTop: 8, paddingBottom: 8, fontSize: '0.82rem' }}
              type="text"
              placeholder="Promo code (try SEAT10 or VIP20)"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-dark btn-sm">
            Apply
          </button>
        </form>

        <div
          style={{
            padding: 14,
            borderRadius: 14,
            background: 'var(--bg-input)',
            border: '1px solid var(--border)',
            marginBottom: 16,
            fontSize: '0.84rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, color: 'var(--text-muted)' }}>
            <span>
              Tickets ({seats} × {unitPrice > 0 ? `₹${unitPrice.toLocaleString('en-IN')}` : 'Free'})
            </span>
            <span className="mono">{subtotal > 0 ? `₹${subtotal.toLocaleString('en-IN')}` : 'Free'}</span>
          </div>
          {discountPct > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, color: 'var(--emerald-bright)' }}>
              <span>Promo ({appliedPromo} • {discountPct}% off)</span>
              <span className="mono">-₹{discountAmount.toLocaleString('en-IN')}</span>
            </div>
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              paddingTop: 8,
              borderTop: '1px solid var(--border)',
              fontWeight: 800,
              fontSize: '0.96rem',
            }}
          >
            <span>Total Payable</span>
            <span className="mono" style={{ color: 'var(--amber)' }}>
              {finalTotal > 0 ? `₹${finalTotal.toLocaleString('en-IN')}` : 'Free'}
            </span>
          </div>
        </div>

        {confirmError && (
          <div
            style={{
              marginBottom: 14,
              padding: '10px 14px',
              borderRadius: 12,
              background: 'var(--danger-soft)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#fca5a5',
              fontSize: '0.84rem',
            }}
          >
            {confirmError}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={busyAction !== null}
            onClick={() => onCancel(hold)}
          >
            {busyAction === 'cancel' ? 'Releasing...' : 'Release Hold'}
          </button>

          {!isExpired && onExtend && (
            <button
              type="button"
              className="btn btn-dark btn-sm"
              disabled={busyAction !== null}
              onClick={() => onExtend(hold)}
            >
              <RefreshCw size={14} />
              {busyAction === 'extend' ? 'Extending...' : '+1m Extend'}
            </button>
          )}

          <button
            type="button"
            className="btn btn-emerald"
            disabled={isExpired || busyAction !== null}
            onClick={() => onConfirm(hold, paymentMethod)}
          >
            <CheckCircle2 size={16} />
            {busyAction === 'confirm'
              ? 'Issuing Pass...'
              : finalTotal > 0
              ? `Pay ₹${finalTotal.toLocaleString('en-IN')} & Confirm`
              : 'Confirm Free Pass'}
          </button>
        </div>
      </div>
    </div>
  );
}
