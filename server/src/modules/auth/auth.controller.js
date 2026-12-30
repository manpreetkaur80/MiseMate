import * as service from './auth.service.js';
import { COOKIE_NAME } from '../../middleware/auth.middleware.js';
import { env } from '../../config/env.js';
import { ok } from '../../shared/utils/http.js';

const cookie = () => ({ httpOnly: true, sameSite: 'lax', secure: env.isProduction });

export async function login(req, res) {
  const { token, user } = await service.login(req.body.email, req.body.password);
  res.cookie(COOKIE_NAME, token, { ...cookie(), maxAge: 8 * 3600 * 1000 });
  ok(res, user, 'Logged in');
}
export function logout(req, res) {
  res.clearCookie(COOKIE_NAME, cookie());
  ok(res, null, 'Logged out');
}
export const me = (req, res) => ok(res, service.publicUser(req.user));
