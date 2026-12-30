// All customer API calls. Uses the project's shared fetch client.
import { api } from '../../../services/api.js';

export const customer = {
  restaurant: () => api.get('/customer/restaurant'),
  menu: () => api.get('/customer/menu'),
  menuItem: (id) => api.get(`/customer/menu/${encodeURIComponent(id)}`),
  tables: (qr, phone) => api.post('/customer/tables', { qr: qr || undefined, phone }),
  availability: (slot) => api.post('/customer/reservations/availability', slot),
  reserve: (booking) => api.post('/customer/reservations', booking),
  reservation: (token) => api.get(`/customer/reservations/${encodeURIComponent(token)}`),
  cancelReservation: (token) => api.post(`/customer/reservations/${encodeURIComponent(token)}/cancel`),
  placeOrder: (order) => api.post('/customer/orders', order),
  order: (token) => api.get(`/customer/orders/${encodeURIComponent(token)}`),
  reviews: () => api.get('/customer/reviews'),
  review: (token, body) => api.post(`/customer/orders/${encodeURIComponent(token)}/review`, body),
};
