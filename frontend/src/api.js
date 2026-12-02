export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  signup: (payload) =>
    apiRequest('/api/auth/signup', { method: 'POST', body: payload }),

  login: (payload) =>
    apiRequest('/api/auth/login', { method: 'POST', body: payload }),

  googleAuth: (payload) =>
    apiRequest('/api/auth/google', { method: 'POST', body: payload }),

  getHealth: () => apiRequest('/api/health'),

  getEvents: () => apiRequest('/api/events'),

  getEventLedger: (eventId) => apiRequest(`/api/events/${eventId}/ledger`),

  getEventBookings: (token, eventId) =>
    apiRequest(`/api/events/${eventId}/bookings`, { token }),

  getAnalytics: () => apiRequest('/api/events/analytics'),

  getMyWaitlist: (token) => apiRequest('/api/events/waitlist/my', { token }),

  joinWaitlist: (token, eventId, desiredSeats = 1) =>
    apiRequest(`/api/events/${eventId}/waitlist`, {
      method: 'POST',
      token,
      body: { desired_seats: desiredSeats },
    }),

  leaveWaitlist: (token, eventId, claimed = false) =>
    apiRequest(`/api/events/${eventId}/waitlist${claimed ? '?claimed=true' : ''}`, {
      method: 'DELETE',
      token,
    }),

  createEvent: (token, payload) =>
    apiRequest('/api/events', { method: 'POST', token, body: payload }),

  createHold: (token, payload) =>
    apiRequest('/api/holds', { method: 'POST', token, body: payload }),

  extendHold: (token, holdId) =>
    apiRequest(`/api/holds/${holdId}/extend`, { method: 'POST', token }),

  cancelHold: (token, holdId) =>
    apiRequest(`/api/holds/${holdId}/cancel`, { method: 'POST', token }),

  confirmBooking: (token, payload) =>
    apiRequest('/api/bookings/confirm', { method: 'POST', token, body: payload }),

  cancelBooking: (token, bookingId) =>
    apiRequest(`/api/bookings/${bookingId}/cancel`, { method: 'POST', token }),

  transferBooking: (token, bookingId, recipientEmail) =>
    apiRequest(`/api/bookings/${bookingId}/transfer`, {
      method: 'POST',
      token,
      body: { recipient_email: recipientEmail },
    }),

  checkinBooking: (token, bookingId) =>
    apiRequest(`/api/bookings/${bookingId}/checkin`, { method: 'POST', token }),

  verifyBooking: (token, bookingId) =>
    apiRequest(`/api/bookings/${bookingId}/verify`, { token }),

  getMyBookings: (token) =>
    apiRequest('/api/bookings/my', { token }),
};
