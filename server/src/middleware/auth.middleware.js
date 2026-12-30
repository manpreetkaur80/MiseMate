import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../shared/utils/http.js';

export const COOKIE_NAME = 'mm_token';

export async function userFromToken(token) {
  if (!token) return null;
  try {
    const { sub } = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(sub);
    return user?.isActive ? user : null;
  } catch {
    return null;
  }
}

export async function requireAuth(req, res, next) {
  req.user = await userFromToken(req.cookies?.[COOKIE_NAME]);
  if (!req.user) throw new ApiError(401, 'Please log in', 'UNAUTHENTICATED');
  next();
}
