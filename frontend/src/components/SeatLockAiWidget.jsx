import React, { useState } from 'react';
import { MessageSquare, Send, Sparkles, X } from './Icons';

export default function SeatLockAiWidget({ events, activeHolds, onSelectEvent }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: 'Hi! Ask me for open events in Hyderabad/Bengaluru, promo codes (try SEAT10 or VIP20), or how 120s atomic holds work.',
    },
  ]);

  function handleSend(e) {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    const lower = q.toLowerCase();

    let reply = '';
    if (lower.includes('promo') || lower.includes('discount') || lower.includes('code')) {
      reply = 'Use SEAT10 for 10% off or VIP20 for 20% off inside the 120s checkout hold modal!';
    } else if (lower.includes('hold') || lower.includes('lock') || lower.includes('expire')) {
      reply = `You currently have ${activeHolds.length} active hold(s). Each lock lasts 120s and can be extended by +1m.`;
    } else if (lower.includes('hyderabad') || lower.includes('bengaluru') || lower.includes('event') || lower.includes('seat')) {
      const matched = events.filter(
        (ev) =>
          (ev.venue || '').toLowerCase().includes(lower) ||
          (ev.name || '').toLowerCase().includes(lower) ||
          Number(ev.available_seats) > 0
      );
      if (matched.length > 0) {
        const top = matched[0];
        reply = `Top pick: "${top.name}" at ${top.venue} (${top.available_seats} open, ${
          top.ticket_price > 0 ? `₹${top.ticket_price}` : 'Free'
        }). Opening details or click View Details on the card!`;
      } else {
        reply = 'No open seats match that query right now, but you can join any sold-out FIFO waitlist.';
      }
    } else {
      reply = `Right now ${events.length} live event(s) are streaming via SSE. Check "3D Seat Explorer" for VIP/Gold/Silver tiers.`;
    }

    setMessages((prev) => [...prev, { role: 'user', text: q }, { role: 'bot', text: reply }]);
    setInput('');
  }

  return (
    <>
      {open && (
        <div className="ai-drawer">
          <div
            style={{
              padding: '12px 16px',
              background: 'var(--bg-elevated)',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '0.84rem' }}>
              <Sparkles size={15} color="var(--emerald-bright)" />
              <span>SEATLOCK AI CONCIERGE</span>
            </div>
            <button type="button" className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => setOpen(false)}>
              <X size={14} />
            </button>
          </div>

          <div style={{ padding: 14, maxHeight: 260, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {messages.map((m, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '86%',
                  padding: '9px 12px',
                  borderRadius: 12,
                  background: m.role === 'user' ? 'var(--emerald)' : 'var(--bg-input)',
                  color: m.role === 'user' ? '#03150e' : 'var(--text-soft)',
                  fontSize: '0.8rem',
                  fontWeight: m.role === 'user' ? 700 : 500,
                }}
              >
                {m.text}
              </div>
            ))}
          </div>

          {events.length > 0 && (
            <div style={{ padding: '0 14px 8px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="city-chip"
                onClick={() => onSelectEvent && onSelectEvent(events[0])}
              >
                Open Top Event
              </button>
              <button
                type="button"
                className="city-chip"
                onClick={() => setInput('Any promo codes?')}
              >
                Promo Codes?
              </button>
            </div>
          )}

          <form
            onSubmit={handleSend}
            style={{
              padding: 10,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              gap: 8,
            }}
          >
            <input
              className="sl-input"
              style={{ padding: '8px 12px', fontSize: '0.8rem' }}
              type="text"
              placeholder="Ask about events, cities, promos..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="btn btn-emerald btn-sm">
              <Send size={13} />
            </button>
          </form>
        </div>
      )}

      <button type="button" className="ai-fab" onClick={() => setOpen((o) => !o)}>
        <MessageSquare size={15} color="var(--emerald-bright)" />
        <span>SEATLOCK AI</span>
      </button>
    </>
  );
}
