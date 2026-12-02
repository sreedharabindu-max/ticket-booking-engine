import { useEffect, useState } from 'react';
import { api } from '../api';

export default function EventLedgerModal({ event, onClose }) {
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLedger = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getEventLedger(event.id);
      setLedger(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLedger();
  }, [event.id]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card wide">
        <div className="modal-header">
          <div>
            <h3>Audit Ledger &amp; G5 Proof &mdash; {event.name}</h3>
            <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Real-time PostgreSQL transaction audit trail and exact seat reconciliation.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.35rem 0.65rem' }}
              onClick={loadLedger}
            >
              Refresh
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.35rem 0.65rem' }}
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>

        {loading && !ledger ? (
          <div className="empty-state">Loading audit ledger...</div>
        ) : error ? (
          <div className="empty-state" style={{ color: 'var(--danger)' }}>
            {error}
          </div>
        ) : ledger ? (
          <div className="stack" style={{ gap: '1rem' }}>
            <div className="metrics-grid">
              <div className="metric-box">
                <div className="metric-val">{ledger.event.total_capacity}</div>
                <div className="metric-label">Total Capacity</div>
              </div>
              <div className="metric-box">
                <div className="metric-val" style={{ color: 'var(--primary)' }}>
                  {ledger.event.available_seats}
                </div>
                <div className="metric-label">Available</div>
              </div>
              <div className="metric-box">
                <div className="metric-val" style={{ color: 'var(--warning)' }}>
                  {ledger.event.active_holds}
                </div>
                <div className="metric-label">Active Holds</div>
              </div>
              <div className="metric-box">
                <div className="metric-val" style={{ color: 'var(--success)' }}>
                  {ledger.event.confirmed_bookings}
                </div>
                <div className="metric-label">Confirmed</div>
              </div>
            </div>

            <div className="idempotency-note" style={{ marginBottom: 0 }}>
              <strong>G5 Reconciliation:</strong>{' '}
              {ledger.event.available_seats} + {ledger.event.active_holds} +{' '}
              {ledger.event.confirmed_bookings} ={' '}
              <strong>{ledger.event.total_capacity}</strong>{' '}
              <span
                className={`badge ${
                  ledger.event.is_reconciled ? 'badge-confirmed' : 'badge-soldout'
                }`}
                style={{ marginLeft: '0.4rem' }}
              >
                {ledger.event.is_reconciled ? 'EXACT MATCH' : 'MISMATCH'}
              </span>
              <div style={{ marginTop: '0.4rem' }}>
                Historical Totals &mdash; Expired Holds: <strong>{ledger.event.expired_holds}</strong> |
                Cancelled Holds: <strong>{ledger.event.cancelled_holds}</strong> |
                Cancelled Bookings: <strong>{ledger.event.cancelled_bookings}</strong>
              </div>
            </div>

            <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
              {ledger.activity.length === 0 ? (
                <div className="empty-state">No hold or booking transactions yet.</div>
              ) : (
                <table className="lab-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Status</th>
                      <th>Seats</th>
                      <th>User</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.activity.map((item) => (
                      <tr key={`${item.kind}-${item.id}`}>
                        <td>
                          <strong>{item.kind}</strong>
                        </td>
                        <td>
                          <span className={`badge badge-${item.status.toLowerCase()}`}>
                            {item.status}
                          </span>
                        </td>
                        <td>{item.seats_count}</td>
                        <td>{item.actor_name || 'User'}</td>
                        <td>{new Date(item.timestamp).toLocaleTimeString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
