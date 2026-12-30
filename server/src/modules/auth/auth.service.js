import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../../models/User.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../shared/utils/http.js';

export const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

export async function login(email, password) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const valid = user && user.isActive && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) throw new ApiError(401, 'Wrong email or password', 'INVALID_CREDENTIALS');
  const token = jwt.sign({ sub: String(user._id) }, env.jwtSecret, { expiresIn: '8h' });
  return { token, user: publicUser(user) };
}
