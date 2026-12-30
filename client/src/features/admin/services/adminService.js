import { api } from '../../../services/api.js';

const save = (base) => (data, id) => (id ? api.patch(`${base}/${id}`, data) : api.post(base, data));

export const admin = {
  dashboard: () => api.get('/admin/dashboard'),
  reports: (days) => api.get(`/admin/reports?days=${days}`),
  orders: (query) => api.get(`/admin/orders?${new URLSearchParams(query)}`),
  reviews: () => api.get('/admin/reviews'),
  saveReview: save('/admin/reviews'),
  menu: () => api.get('/admin/menu'),
  saveMenuItem: save('/admin/menu'),
  removeMenuItem: (id) => api.del(`/admin/menu/${id}`),
  categories: () => api.get('/admin/categories'),
  saveCategory: save('/admin/categories'),
  inventory: () => api.get('/admin/inventory'),
  saveIngredient: save('/admin/inventory/ingredients'),
  addBatch: (d) => api.post('/admin/inventory/batches', d),
  adjust: (d) => api.post('/admin/inventory/adjustments', d),
  transactions: () => api.get('/admin/inventory/transactions'),
  recipes: () => api.get('/admin/recipes'),
  saveRecipe: save('/admin/recipes'),
  forecast: (window, horizon) => api.get(`/admin/analytics/demand-forecast?window=${window}&horizon=${horizon}`),
  waste: () => api.get('/admin/waste'),
  addWaste: (d) => api.post('/admin/waste', d),
  wasteSummary: (days) => api.get(`/admin/analytics/waste?days=${days}`),
  restaurant: () => api.get('/admin/restaurant'),
  saveRestaurant: (d) => api.patch('/admin/restaurant', d),
  tables: () => api.get('/admin/tables'),
  saveTable: save('/admin/tables'),
  staff: () => api.get('/admin/staff'),
  saveStaff: save('/admin/staff'),
};
