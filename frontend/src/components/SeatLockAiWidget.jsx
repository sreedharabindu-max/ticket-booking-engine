import { useState } from 'react';

export default function SeatLockAiWidget({
  events = [],
  activeHolds = [],
  confirmedBookings = [],
  onNavigate,
}) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! Ask me about open seats, your 120s holds, or how SeatLock prevents overselling.',
    },
  ]);

  const totalOpen = events.reduce((s, e) => s + (e.available_seats || 0), 0);

  const handleAsk = (e, preset) => {
    if (e) e.preventDefault();
    const q = (preset ?? question).trim();
    if (!q) return;

    const lower = q.toLowerCase();
    let reply = `There are ${events.length} live event(s) with ${totalOpen} open seat(s). You currently have ${activeHolds.length} active hold(s) and ${confirmedBookings.length} confirmed ticket(s).`;

    if (lower.includes('hold') || lower.includes('120') || lower.includes('expire')) {
      reply =
        'Holds lock seats atomically in PostgreSQL for 120 seconds (extendable once by +60s). If unconfirmed, the 5s sweeper & lazy expiry release them automatically.';
    } else if (lower.includes('oversell') || lower.includes('guarantee') || lower.includes('g1')) {
      reply =
        'SeatLock enforces G1-G5 at the PostgreSQL layer: atomic conditional UPDATEs prevent oversell, FOR UPDATE SKIP LOCKED recovers expired holds, and idempotency_key prevents duplicate confirmations.';
    } else if (lower.includes('best') || lower.includes('open') || lower.includes('available')) {
      const top = [...events].sort((a, b) => b.available_seats - a.available_seats)[0];
      reply = top
        ? `"${top.name}" has the most open seats right now (${top.available_seats}/${top.total_capacity} open at ${top.venue || 'Main Auditorium'}).`
        : 'No events are currently listed. Click "Host an Event" to publish one!';
    }

    setMessages((prev) => [...prev, { role: 'user', text: q }, { role: 'assistant', text: reply }]);
    if (!preset) setQuestion('');
  };

  return (
    <>
      {open && (
        <div className="ai-drawer" role="dialog" aria-label="SeatLock AI Assistant">
          <div
            style={{
              padding: '0.8rem 1rem',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'linear-gradient(135deg, rgba(244,93,120,0.14), transparent)',
            }}
          >
            <div>
              <strong style={{ fontSize: '0.88rem' }}>SEATLOCK AI</strong>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                Live Inventory &amp; G1-G5 Concierge
              </div>
            </div>
            <button
              type="button"
              className="btn btn-dark"
              style={{ padding: '0.25rem 0.65rem', fontSize: '0.75rem' }}
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </div>

          <div
            style={{
              padding: '0.85rem',
              maxHeight: '230px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.55rem',
            }}
          >
            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  background: m.role === 'user' ? 'var(--pink)' : 'var(--bg-input)',
                  color: m.role === 'user' ? '#ffffff' : 'var(--text)',
                  padding: '0.55rem 0.78rem',
                  borderRadius: '12px',
                  fontSize: '0.8rem',
                  lineHeight: 1.4,
                  maxWidth: '88%',
                }}
              >
                {m.text}
              </div>
            ))}
          </div>

          <div style={{ padding: '0 0.85rem 0.6rem', display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="city-chip"
              onClick={() => handleAsk(null, 'Which event has most open seats?')}
            >
              Open seats?
            </button>
            <button
              type="button"
              className="city-chip"
              onClick={() => handleAsk(null, 'How does 120s hold work?')}
            >
              120s holds?
            </button>
            {onNavigate && (
              <button
                type="button"
                className="city-chip"
                onClick={() => {
                  onNavigate('lab');
                  setOpen(false);
                }}
              >
                Open Lab
              </button>
            )}
          </div>

          <form
            onSubmit={handleAsk}
            style={{
              padding: '0.65rem 0.85rem',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              gap: '0.45rem',
            }}
          >
            <input
              type="text"
              placeholder="Ask SeatLock AI..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              style={{ flex: 1, padding: '0.45rem 0.75rem', fontSize: '0.82rem' }}
            />
            <button
              type="submit"
              className="btn btn-pink"
              style={{ padding: '0.45rem 0.85rem', fontSize: '0.78rem' }}
            >
              Send
            </button>
          </form>
        </div>
      )}

      <button type="button" className="ai-fab" onClick={() => setOpen((o) => !o)}>
        <span style={{ color: 'var(--pink)' }}>&#128172;</span>
        <span>SEATLOCK AI</span>
      </button>
    </>
  );
}
