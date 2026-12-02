function DeterministicQrSvg({ seed }) {
  const size = 7;
  const cells = [];
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const bit = ((hash >> ((r * size + c) % 24)) ^ (r * 7 + c * 13)) & 1;
      const isCorner = (r < 2 && c < 2) || (r < 2 && c > size - 3) || (r > size - 3 && c < 2);
      if (isCorner || bit === 1) {
        cells.push(<rect key={`${r}-${c}`} x={c * 10} y={r * 10} width="8" height="8" rx="1.5" fill="#0f172a" />);
      }
    }
  }

  return (
    <svg width="70" height="70" viewBox="0 0 70 70" aria-hidden="true">
      {cells}
    </svg>
  );
}

export default function TicketModal({ booking, user, onClose, onCopyId }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h3>Digital Event Pass</h3>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.35rem 0.65rem' }}
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div className="ticket-pass">
          <div className="ticket-top">
            <span className="tag-pill tag-emerald">CONFIRMED ENTRY PASS</span>
            <h4>{booking.event_name}</h4>
            <div style={{ fontSize: '0.82rem', opacity: 0.82 }}>
              Holder: {user?.name || user?.email}
            </div>
          </div>

          <div className="ticket-body">
            <div className="ticket-meta-grid">
              <div>
                <div className="ticket-meta-label">Seats</div>
                <strong>
                  {booking.seats_count} {booking.seats_count === 1 ? 'Seat' : 'Seats'}
                </strong>
              </div>
              <div>
                <div className="ticket-meta-label">Status</div>
                <strong>{booking.status}</strong>
              </div>
              <div>
                <div className="ticket-meta-label">Booking Ref</div>
                <code>{booking.id.slice(0, 8).toUpperCase()}</code>
              </div>
              <div>
                <div className="ticket-meta-label">Issued</div>
                <span>{new Date(booking.created_at).toLocaleTimeString()}</span>
              </div>
            </div>
            <div className="ticket-qr">
              <DeterministicQrSvg seed={booking.id} />
            </div>
          </div>
        </div>

        <div className="idempotency-note">
          <strong>Booking ID:</strong> <code>{booking.id}</code>
          <br />
          <strong>Idempotency Key:</strong> <code>{booking.idempotency_key}</code>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem' }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{ flex: 1 }}
            onClick={() => onCopyId(booking.id)}
          >
            Copy Booking ID
          </button>
          <button type="button" className="btn btn-cobalt" style={{ flex: 1 }} onClick={() => window.print()}>
            Print Pass
          </button>
        </div>
      </div>
    </div>
  );
}
