import { notFoundError } from '../shared/utils/http.js';

export function notFound(req) {
  throw notFoundError(`No route for ${req.method} ${req.originalUrl}`);
}
