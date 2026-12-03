export const FILTER_CITIES = ['All Cities', 'Hyderabad', 'Bengaluru', 'Mumbai', 'Delhi'];
export const HOST_CITIES = ['Hyderabad', 'Bengaluru', 'Mumbai', 'Delhi'];
export const EVENT_CATEGORIES = [
  'Music',
  'Technology',
  'Sports',
  'Comedy',
  'Arts & Design',
  'General',
];

export function inferEventCity(event = {}) {
  const explicit = String(event.city || '').trim();
  if (HOST_CITIES.some((c) => c.toLowerCase() === explicit.toLowerCase())) {
    return HOST_CITIES.find((c) => c.toLowerCase() === explicit.toLowerCase());
  }

  const hay = `${event.venue || ''} ${event.name || ''}`.toLowerCase();
  if (/(hyderabad|shilpakala|hicc|deccan|gachibowli|secunderabad)/.test(hay)) return 'Hyderabad';
  if (/(bengaluru|bangalore|palace grounds|chowdiah|koramangala|indiranagar)/.test(hay)) return 'Bengaluru';
  if (/(mumbai|ncpa|jio world|bandra|worli|colaba)/.test(hay)) return 'Mumbai';
  if (/(delhi|arun jaitley|india habitat|connaught|ncr)/.test(hay)) return 'Delhi';
  return '';
}

export function inferEventCategory(event = {}) {
  const raw = String(event.category || '').trim();
  const hay = `${event.name || ''} ${event.venue || ''} ${event.description || ''}`.toLowerCase();

  // Exact match for standard frontend categories
  if (EVENT_CATEGORIES.includes(raw) && raw !== 'General') {
    return raw;
  }

  // Legacy backend categories compatibility
  if (raw === 'Concerts' || raw === 'Festivals') {
    if (/(comedy|stand-up|standup)/.test(hay)) return 'Comedy';
    if (/(\bart\b|\barts\b|sculpture|design|expo|gallery)/.test(hay)) return 'Arts & Design';
    if (/(tech|\bai\b|systems|cloud|fintech|summit|\bconf\b)/.test(hay)) return 'Technology';
    if (/(music|symphony|concert|jazz|acoustic|electronic|indie|soundscape|festival)/.test(hay)) return 'Music';
  }
  if (raw === 'Workshops') return 'Technology';

  // Keyword inference from title / venue / description
  if (/(music|symphony|concert|jazz|acoustic|electronic|indie|soundscape)/.test(hay)) return 'Music';
  if (/(tech|\bai\b|systems|cloud|fintech|summit|\bconf\b|workshop|hack|code|\bdev\b|software)/.test(hay)) return 'Technology';
  if (/(sport|t20|cricket|football|\bcup\b|marathon|stadium|match)/.test(hay)) return 'Sports';
  if (/(comedy|stand-up|standup|improv|gala|laugh)/.test(hay)) return 'Comedy';
  if (/(\bart\b|\barts\b|design|sculpture|expo|gallery|exhibition|museum)/.test(hay)) return 'Arts & Design';

  return 'General';
}

export function isBenchmarkEvent(event = {}) {
  const hay = `${event?.name || event?.event_name || ''} ${event?.venue || event?.event_venue || ''}`.toLowerCase();
  return /(g1 race|g1 load|g3-g5|concurrency stress bench|race benchmark|race probe|stress bench|load event)/.test(hay);
}
