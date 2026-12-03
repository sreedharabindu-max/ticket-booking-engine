import { inferEventCategory } from './eventMetadata';

const u = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1000&q=85`;

// All IDs below live-verified HTTP 200 (image/jpeg)
const SYMPHONY_POOL = [
  u('1507838153414-b4b713384a76'), // Grand concert hall strings & stage spotlights
  u('1465847899084-d164df4dedc6'), // Symphony orchestra live hall
  u('1511671782779-c97d3d27a1d4'), // Studio / live stage spotlight music
  u('1514320291840-2e0a9bf2a9ae'), // Warm auditorium live orchestra lights
];

const ELECTRONIC_POOL = [
  u('1470229722913-7c0e2dbbafd3'), // Packed electronic music festival crowd & lasers
  u('1514525253161-7a46d19cd819'), // Emerald/cyan laser stage beams & haze
  u('1516450360452-9312f5e86fc7'), // Vibrant DJ arena nightlife crowd
  u('1459749411175-04bf5292ceea'), // Electric festival lights & stage crowd
];

const JAZZ_INDIE_POOL = [
  u('1511192336575-5a79af67a629'), // Moody live jazz brass/club stage
  u('1415201364774-f6f0bb35f28f'), // Intimate warm jazz saxophone / club spotlight
  u('1501281668745-f7f57925c3b4'), // Indie stage crowd with tungsten beams
  u('1493225457124-a3eb161ffa5f'), // Acoustic / indie live concert artist
];

const TECH_KEYNOTE_POOL = [
  u('1540575467063-178a50c2df87'), // Modern tech keynote auditorium & audience
  u('1505373877841-8d25f7d46678'), // Developer conference speaker under LED lights
  u('1591115765373-5207764f72e7'), // Summit keynote hall presentation
  u('1515187029135-18ee286d815b'), // Conference networking & auditorium stage
];

const CRICKET_STADIUM_POOL = [
  u('1540747913346-19e32dc3e97e'), // Floodlit packed cricket/sports arena at night
  u('1531415074968-036ba1b575da'), // Dramatic cricket pitch & stadium lights
  u('1522778119026-d647f0596c20'), // Illuminated night sports stadium bowl
  u('1489944440615-453fc2b6a9a9'), // Bright stadium stands under night sky
];

const COMEDY_CLUB_POOL = [
  u('1585699324551-f6c309eedeca'), // Comedy club stage microphone under spotlight
  u('1527224857830-43a7acc85260'), // Warm theater comedy venue crowd & stage
  u('1516280440614-37939bbacd81'), // Moody vocal/stand-up stage microphone
];

const GALLERY_ART_POOL = [
  u('1518998053901-5348d3961a04'), // Contemporary museum gallery lighting
  u('1544967082-d9d25d867d66'), // Dramatic modern art gallery installation
  u('1536924940846-227afb31e2a5'), // Modern sculpture & illuminated canvases
  u('1577720580479-7d839d829c73'), // Architectural exhibition hallway
];

const SERVER_BENCHMARK_POOL = [
  u('1558494949-ef010cbdcc31'), // Enterprise data center server racks
  u('1597852074816-d933c7d2b988'), // Glowing fiber-optic server rack hardware
  u('1518770660439-4636190af475'), // High-speed circuit/server node dark neon
  u('1550751827-4bd374c3f58b'), // Dark cybersecurity & systems network grid
];

const GENERAL_POOL = [
  u('1492684223066-81342ee5ff30'), // Atmospheric evening festival celebration lights
  u('1506157786151-b8491531f063'), // Evening festival crowd silhouettes
  u('1533174072545-7a4b6ad7a6c3'), // Bright twilight stage atmosphere
  u('1503095396549-807759245b35'), // Velvet theatre / evening showcase hall
];

const CATEGORY_POOLS = {
  Music: [...SYMPHONY_POOL, ...ELECTRONIC_POOL, ...JAZZ_INDIE_POOL],
  Technology: TECH_KEYNOTE_POOL,
  Sports: CRICKET_STADIUM_POOL,
  Comedy: COMEDY_CLUB_POOL,
  'Arts & Design': GALLERY_ART_POOL,
  General: GENERAL_POOL,
};

function hashSeed(input) {
  const str = String(input || 'seatlock');
  let h = 5381;
  for (let i = 0; i < str.length; i += 1) {
    h = (Math.imul(h, 33) ^ str.charCodeAt(i)) >>> 0;
  }
  return h;
}

function resolveMatchedPool(event = {}) {
  const title = String(event?.name || event?.event_name || '');
  const venue = String(event?.venue || event?.event_venue || '');
  const hay = `${title} ${venue}`.toLowerCase();

  // Tier 2: Specific Title & Venue Keyword Precision Matching
  if (/(benchmark|\brace\b|stress|\bload\b|\bg1\b|\bg3\b|concurrency)/.test(hay)) {
    return SERVER_BENCHMARK_POOL;
  }
  if (/(symphony|orchestra|classical)/.test(hay)) {
    return SYMPHONY_POOL;
  }
  if (/(electronic|synth|\bdj\b|beats|soundscape)/.test(hay)) {
    return ELECTRONIC_POOL;
  }
  if (/(jazz|acoustic|indie)/.test(hay)) {
    return JAZZ_INDIE_POOL;
  }
  if (/(\bai\b|distributed|fintech|cloud|summit|\bconf\b|workshop|systems|software)/.test(hay)) {
    return TECH_KEYNOTE_POOL;
  }
  if (/(cricket|t20|stadium|championship|football|arena)/.test(hay)) {
    return CRICKET_STADIUM_POOL;
  }
  if (/(comedy|stand-up|standup|gala|improv)/.test(hay)) {
    return COMEDY_CLUB_POOL;
  }
  if (/(\bart\b|\barts\b|sculpture|expo|gallery|design|museum)/.test(hay)) {
    return GALLERY_ART_POOL;
  }

  // Tier 3: Category & Hash Rotation
  const cat = inferEventCategory({ ...event, name: title, venue });
  return CATEGORY_POOLS[cat] || GENERAL_POOL;
}

export function getEventPhoto(event = {}) {
  // Tier 1: Custom Organizer Photo URL
  const explicit = String(event?.image_url || event?.event_image_url || '').trim();
  if (/^https?:\/\/.+/i.test(explicit)) {
    return explicit;
  }

  const title = String(event?.name || event?.event_name || '');
  const venue = String(event?.venue || event?.event_venue || '');
  const seed = hashSeed(`${event?.id || ''}+${title}+${venue}`);
  const pool = resolveMatchedPool(event);

  return pool[seed % pool.length];
}

export function getEventSecondaryPhoto(event = {}) {
  const primary = getEventPhoto(event);
  const pool = resolveMatchedPool(event);
  const candidate = pool.find((img) => img !== primary);
  return candidate || GENERAL_POOL[0];
}

// Keep alias so existing imports keep working cleanly
export const getEventBannerImage = getEventPhoto;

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
