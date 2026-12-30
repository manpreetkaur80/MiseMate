import { api } from '../../../services/api.js';

export const waiterApi = {
  dashboard: () => api.get('/waiter/dashboard'),
  menu: () => api.get('/waiter/menu'),
  tables: () => api.get('/waiter/tables'),
  setTableStatus: (id, status) => api.patch(`/waiter/tables/${id}/status`, { status }),
  reservations: () => api.get('/waiter/reservations'),
  seatReservation: (id) => api.patch(`/waiter/reservations/${id}/seat`),
  cancelReservation: (id) => api.patch(`/waiter/reservations/${id}/cancel`),
  orders: (scope = 'active') => api.get(`/waiter/orders?scope=${scope}`),
  createOrder: (order) => api.post('/waiter/orders', order),
  cancelOrder: (id) => api.patch(`/waiter/orders/${id}`, { status: 'CANCELLED' }),
  sendToKitchen: (id) => api.post(`/waiter/orders/${id}/send-to-kitchen`),
  served: (id) => api.patch(`/waiter/orders/${id}/served`),
  bills: () => api.get('/waiter/bills'),
  createBill: (orderId, discountPercent) => api.post('/waiter/bills', { orderId, discountPercent }),
  paymentConfig: () => api.get('/waiter/payments/config'),
  razorpayOrder: (id) => api.post(`/waiter/bills/${id}/razorpay-order`),
  razorpayVerify: (id, result) => api.post(`/waiter/bills/${id}/razorpay-verify`, result),
  pay: (id, method) => api.patch(`/waiter/bills/${id}/payment`, { method }),
};
