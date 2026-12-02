import React, { useEffect, useRef, useState } from 'react';

export function getRemainingMs(expiresAt) {
  if (!expiresAt) return 0;
  const ts = new Date(expiresAt).getTime();
  return Number.isFinite(ts) ? Math.max(0, ts - Date.now()) : 0;
}

export function formatMmSs(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const clamped = Math.max(0, totalSeconds);
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function CountdownTimer({ expiresAt, onExpire, onTick }) {
  const [remainingMs, setRemainingMs] = useState(() => getRemainingMs(expiresAt));
  const firedExpireRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  const onTickRef = useRef(onTick);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    onTickRef.current = onTick;
  }, [onTick]);

  useEffect(() => {
    firedExpireRef.current = false;
  }, [expiresAt]);

  useEffect(() => {
    const update = () => {
      const next = getRemainingMs(expiresAt);
      setRemainingMs(next);
      const secs = Math.max(0, Math.ceil(next / 1000));
      if (onTickRef.current) onTickRef.current(secs);
      if (next <= 0 && !firedExpireRef.current) {
        firedExpireRef.current = true;
        if (onExpireRef.current) onExpireRef.current();
      }
    };

    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  return <span>{formatMmSs(remainingMs)}</span>;
}
