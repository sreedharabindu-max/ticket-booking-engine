import { inferEventCategory } from './eventMetadata';

const MUSIC_IMAGES = [
  'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=900&q=80',
];

const TECH_IMAGES = [
  'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=900&q=80',
];

const BENCHMARK_IMAGES = [
  'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=900&q=80',
];

const SPORTS_IMAGE =
  'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=900&q=80';
const COMEDY_IMAGE =
  'https://images.unsplash.com/photo-1585699324551-f6c309eedeca?auto=format&fit=crop&w=900&q=80';
const ARTS_IMAGE =
  'https://images.unsplash.com/photo-1518998053901-5348d3961a04?auto=format&fit=crop&w=900&q=80';
const GENERAL_IMAGE =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=80';

function hashSeed(input) {
  const str = String(input || 'seatlock');
  let h = 5381;
  for (let i = 0; i < str.length; i += 1) {
    h = (Math.imul(h, 33) ^ str.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function getEventBannerImage(event = {}) {
  const explicit = String(event?.image_url || event?.event_image_url || '').trim();
  if (/^https?:\/\/.+/i.test(explicit)) {
    return explicit;
  }

  const title = String(event?.name || event?.event_name || '');
  const venue = String(event?.venue || event?.event_venue || '');
  const hay = `${title} ${venue}`.toLowerCase();
  const seed = hashSeed(`${title}|${venue}|${event?.id || ''}`);

  // Dedicated high-tech cyber/server look for G1/G3-G5 concurrency & load benchmarks
  if (/(race benchmark|g1 race|g3-g5|g1 load|stress bench|benchmark|race probe|load event|concurrency)/.test(hay)) {
    return BENCHMARK_IMAGES[seed % BENCHMARK_IMAGES.length];
  }

  const cat = inferEventCategory({ ...event, name: title, venue });
  if (cat === 'Music' || /(music|symphony|concert|jazz|acoustic|electronic|indie|soundscape)/.test(hay)) {
    if (/(jazz|acoustic)/.test(hay)) return MUSIC_IMAGES[3];
    if (/(electronic|soundscape|edm|festival)/.test(hay)) return MUSIC_IMAGES[2];
    if (/(symphony|indie|orchestra)/.test(hay)) return MUSIC_IMAGES[0];
    return MUSIC_IMAGES[seed % MUSIC_IMAGES.length];
  }
  if (cat === 'Technology' || /(tech|\bai\b|systems|fintech|cloud|summit|conf|workshop|distributed)/.test(hay)) {
    if (/(fintech|cloud)/.test(hay)) return TECH_IMAGES[1];
    if (/(distributed|systems|\bai\b)/.test(hay)) return TECH_IMAGES[0];
    return TECH_IMAGES[seed % TECH_IMAGES.length];
  }
  if (cat === 'Sports' || /(sport|t20|cricket|football|stadium|arena)/.test(hay)) {
    return SPORTS_IMAGE;
  }
  if (cat === 'Comedy' || /(comedy|stand-up|standup)/.test(hay)) {
    return COMEDY_IMAGE;
  }
  if (cat === 'Arts & Design' || /(\bart\b|\barts\b|expo|sculpture|gallery|design)/.test(hay)) {
    return ARTS_IMAGE;
  }

  return GENERAL_IMAGE;
}

export function getEventFallbackSvg(event = {}) {
  const cat = inferEventCategory({
    ...event,
    name: event?.name || event?.event_name,
    venue: event?.venue || event?.event_venue,
  });
  const palette =
    cat === 'Technology'
      ? ['#0891b2', '#1e3a8a']
      : cat === 'Sports'
      ? ['#10b981', '#065f46']
      : cat === 'Comedy'
      ? ['#f59e0b', '#9a3412']
      : cat === 'Arts & Design'
      ? ['#8b5cf6', '#0d9488']
      : ['#10b981', '#06b6d4'];

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 320'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='${palette[0]}' stop-opacity='0.55'/><stop offset='100%' stop-color='${palette[1]}' stop-opacity='0.85'/></linearGradient></defs><rect width='800' height='320' fill='#090d16'/><rect width='800' height='320' fill='url(#g)'/><circle cx='640' cy='90' r='160' fill='${palette[0]}' fill-opacity='0.22'/><circle cx='140' cy='240' r='130' fill='${palette[1]}' fill-opacity='0.24'/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
