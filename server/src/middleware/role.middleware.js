import { ApiError } from '../shared/utils/http.js';

export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) throw new ApiError(403, 'You do not have access', 'FORBIDDEN');
  next();
};
