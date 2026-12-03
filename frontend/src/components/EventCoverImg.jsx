import React, { useEffect, useState } from 'react';
import { getEventFallbackSvg, getEventPhoto, getEventSecondaryPhoto } from '../utils/eventImages';

export default function EventCoverImg({
  event,
  className = '',
  style = {},
  alt,
  loading = 'lazy',
}) {
  const primarySrc = getEventPhoto(event);
  const secondarySrc = getEventSecondaryPhoto(event);
  const fallbackSvg = getEventFallbackSvg(event);

  const [src, setSrc] = useState(primarySrc);
  const [stage, setStage] = useState(0); // 0=primary, 1=secondary photo, 2=svg canvas
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setSrc(primarySrc);
    setStage(0);
    setLoaded(false);
  }, [primarySrc]);

  return (
    <>
      {!loaded && <div className="ev-shimmer" aria-hidden="true" />}
      <img
        src={src}
        alt={alt || event?.name || event?.event_name || 'SeatLock Event Cover'}
        loading={loading}
        className={className}
        style={{
          ...style,
          opacity: loaded ? 1 : 0,
          transition: 'opacity 0.35s ease, transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (stage === 0 && secondarySrc && secondarySrc !== src) {
            setStage(1);
            setSrc(secondarySrc);
          } else if (stage < 2) {
            setStage(2);
            setSrc(fallbackSvg);
            setLoaded(true);
          }
        }}
      />
    </>
  );
}
