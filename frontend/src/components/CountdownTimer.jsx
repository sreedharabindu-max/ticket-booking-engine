import { useEffect, useRef, useState } from 'react';

export function getRemainingMs(expiresAt) {
  return Math.max(0, new Date(expiresAt).getTime() - Date.now());
}

export function formatMmSs(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const clamped = Math.max(0, totalSeconds);
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function CountdownTimer({ expiresAt, onExpire }) {
  const [remainingMs, setRemainingMs] = useState(() => getRemainingMs(expiresAt));
  const firedExpireRef = useRef(false);

  useEffect(() => {
    firedExpireRef.current = false;
  }, [expiresAt]);

  useEffect(() => {
    const update = () => {
      const next = getRemainingMs(expiresAt);
      setRemainingMs(next);
      if (next <= 0 && !firedExpireRef.current) {
        firedExpireRef.current = true;
        if (onExpire) onExpire();
      }
    };

    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [expiresAt, onExpire]);

  return <span>{formatMmSs(remainingMs)}</span>;
}
