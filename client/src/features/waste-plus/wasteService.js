import { api } from '../../services/api.js';

export const wasteApi = {
  overview: (days, cover, buffer) => api.get(`/waste-plus/admin/overview?days=${days}&cover=${cover}&buffer=${buffer}`),
  staffReports: () => api.get('/waste-plus/admin/reports'),
  disposals: () => api.get('/waste-plus/admin/disposals'),
  addDisposal: (d) => api.post('/waste-plus/admin/disposals', d),
  recordExpired: () => api.post('/waste-plus/admin/expire'),
  dishes: () => api.get('/waste-plus/dishes'),
  myReports: () => api.get('/waste-plus/reports'),
  addReport: (d) => api.post('/waste-plus/reports', d),
};
