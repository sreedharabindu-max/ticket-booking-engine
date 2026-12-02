export function formatLocalDateTime(value) {
  if (!value) return 'Upcoming Live';
  const raw = String(value).trim();
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw;
  }
  const datePart = parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = parsed.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} • ${timePart}`;
}

export function buildEventShareUrl(eventId) {
  if (typeof window === 'undefined' || !eventId) return '';
  const url = new URL(window.location.href);
  url.search = `?event=${encodeURIComponent(eventId)}`;
  url.hash = '';
  return url.toString();
}

export function downloadEventIcs({ name, venue, event_date, description }) {
  const safeName = String(name || 'SeatLock Event');
  const parsed = event_date ? new Date(event_date) : null;
  const start =
    parsed && !Number.isNaN(parsed.getTime())
      ? parsed
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

  const fmtUtc = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SeatLock//Ticketing//EN',
    'BEGIN:VEVENT',
    `SUMMARY:${safeName}`,
    `LOCATION:${venue || 'Main Auditorium'}`,
    `DTSTART:${fmtUtc(start)}`,
    `DTEND:${fmtUtc(end)}`,
    `DESCRIPTION:${description || 'Confirmed SeatLock Ticket Reservation'}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName.replace(/[^a-z0-9]/gi, '_')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
