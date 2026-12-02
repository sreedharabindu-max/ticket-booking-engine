const crypto = require('crypto');

const CURATED_ORGANIZER_ID = '11111111-1111-4111-8111-111111111111';

const DEFAULT_EVENTS = [
  {
    id: '20000000-0000-4000-8000-000000000001',
    name: 'Hyderabad Indie Symphony Night',
    city: 'Hyderabad',
    venue: 'Shilpakala Vedika, Hyderabad',
    category: 'Music',
    ticket_price: 799,
    total_capacity: 120,
    days_ahead: 5,
    description: 'Live contemporary orchestra & indie rock crossover under dome lighting in Hyderabad.',
  },
  {
    id: '20000000-0000-4000-8000-000000000002',
    name: 'Hyderabad Distributed Systems & AI Conf',
    city: 'Hyderabad',
    venue: 'HICC Novotel, Hyderabad',
    category: 'Technology',
    ticket_price: 1299,
    total_capacity: 150,
    days_ahead: 7,
    description: 'Systems architecture talks covering atomic seat locks, Postgres internals, and AI scale.',
  },
  {
    id: '20000000-0000-4000-8000-000000000003',
    name: 'Deccan Contemporary Arts Expo',
    city: 'Hyderabad',
    venue: 'State Art Gallery, Hyderabad',
    category: 'Arts & Design',
    ticket_price: 499,
    total_capacity: 80,
    days_ahead: 9,
    description: 'Curated modern sculpture, mixed-media installation, and design pavilion.',
  },
  {
    id: '20000000-0000-4000-8000-000000000004',
    name: 'Bengaluru Electronic Soundscape',
    city: 'Bengaluru',
    venue: 'Palace Grounds, Bengaluru',
    category: 'Music',
    ticket_price: 999,
    total_capacity: 200,
    days_ahead: 6,
    description: 'Open-air synthwave and electronic live AV production at Palace Grounds.',
  },
  {
    id: '20000000-0000-4000-8000-000000000005',
    name: 'Bengaluru Stand-Up Comedy Gala',
    city: 'Bengaluru',
    venue: 'Chowdiah Memorial Hall, Bengaluru',
    category: 'Comedy',
    ticket_price: 599,
    total_capacity: 100,
    days_ahead: 8,
    description: 'Two hours of unscripted crowd work and headliner stand-up sets.',
  },
  {
    id: '20000000-0000-4000-8000-000000000006',
    name: 'Mumbai Harbor Jazz & Acoustic Fest',
    city: 'Mumbai',
    venue: 'NCPA Mumbai',
    category: 'Music',
    ticket_price: 899,
    total_capacity: 120,
    days_ahead: 10,
    description: 'Seaside quartet jazz and acoustic storytelling at NCPA Tata Theatre.',
  },
  {
    id: '20000000-0000-4000-8000-000000000007',
    name: 'Mumbai FinTech & Cloud Summit',
    city: 'Mumbai',
    venue: 'Jio World Centre, Mumbai',
    category: 'Technology',
    ticket_price: 1499,
    total_capacity: 200,
    days_ahead: 11,
    description: 'Enterprise payments engineering, idempotency, and real-time ledgers at scale.',
  },
  {
    id: '20000000-0000-4000-8000-000000000008',
    name: 'Delhi Championship T20 Fan Arena',
    city: 'Delhi',
    venue: 'Arun Jaitley Stadium, Delhi',
    category: 'Sports',
    ticket_price: 699,
    total_capacity: 180,
    days_ahead: 12,
    description: 'High-energy cricket fan pavilion, floodlit hospitality stands, and live match feed.',
  },
  {
    id: '20000000-0000-4000-8000-000000000009',
    name: 'Delhi Modern Sculpture & Design Showcase',
    city: 'Delhi',
    venue: 'India Habitat Centre, Delhi',
    category: 'Arts & Design',
    ticket_price: 549,
    total_capacity: 95,
    days_ahead: 14,
    description: 'Architectural lighting, kinetic design objects, and studio curator walkthroughs.',
  },
];

async function seedDefaultEvents(client) {
  const placeholderHash = crypto.randomBytes(32).toString('hex');
  await client.query(
    `INSERT INTO users (id, name, email, password_hash)
     VALUES ($1, 'SeatLock Curated', 'curated@seatlock.io', $2)
     ON CONFLICT (email) DO NOTHING`,
    [CURATED_ORGANIZER_ID, placeholderHash]
  );

  const orgRes = await client.query(
    `SELECT id FROM users WHERE email = 'curated@seatlock.io' LIMIT 1`
  );
  const organizerId = orgRes.rows[0]?.id || CURATED_ORGANIZER_ID;

  for (const ev of DEFAULT_EVENTS) {
    const existing = await client.query(
      `SELECT id FROM events WHERE id = $1 OR LOWER(name) = LOWER($2) LIMIT 1`,
      [ev.id, ev.name]
    );

    if (existing.rowCount > 0) {
      await client.query(
        `UPDATE events
         SET city = CASE WHEN COALESCE(city, '') = '' THEN $2 ELSE city END
         WHERE id = $1`,
        [existing.rows[0].id, ev.city]
      );
      continue;
    }

    const eventDate = new Date(Date.now() + ev.days_ahead * 24 * 60 * 60 * 1000);
    await client.query(
      `INSERT INTO events (id, organizer_id, name, city, venue, event_date, category, description, ticket_price, total_capacity, available_seats)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
       ON CONFLICT (id) DO NOTHING`,
      [
        ev.id,
        organizerId,
        ev.name,
        ev.city,
        ev.venue,
        eventDate,
        ev.category,
        ev.description,
        ev.ticket_price,
        ev.total_capacity,
      ]
    );
  }
}

module.exports = { seedDefaultEvents, DEFAULT_EVENTS };
