import { api } from '../../../services/api.js';

export const kitchenService = {
  dashboard: () => api.get('/kitchen/dashboard'),
  orders: (status) => api.get(status ? `/kitchen/orders?status=${status}` : '/kitchen/orders'),
  setStatus: (id, status) => api.patch(`/kitchen/orders/${id}/status`, { status }),
};
