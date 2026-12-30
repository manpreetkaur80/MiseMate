import { badRequest } from '../../shared/utils/http.js';

export function loginBody({ email, password }) {
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw badRequest('Email and password are required');
  }
  return { email: email.trim().toLowerCase(), password };
}
