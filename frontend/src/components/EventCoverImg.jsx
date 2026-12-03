import React, { useEffect, useState } from 'react';
import { getEventBannerImage, getEventFallbackSvg } from '../utils/eventImages';

export default function EventCoverImg({
  event,
  className = '',
  style = {},
  alt,
  loading = 'lazy',
}) {
  const primarySrc = getEventBannerImage(event);
  const [src, setSrc] = useState(primarySrc);

  useEffect(() => {
    setSrc(primarySrc);
  }, [primarySrc]);

  return (
    <img
      src={src}
      alt={alt || event?.name || event?.event_name || 'SeatLock Event Cover'}
      loading={loading}
      className={className}
      style={style}
      onError={() => {
        const fallback = getEventFallbackSvg(event);
        if (src !== fallback) setSrc(fallback);
      }}
    />
  );
}
