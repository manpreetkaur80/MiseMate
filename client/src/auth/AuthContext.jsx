import { createContext, useContext, useEffect, useState } from 'react';
import * as auth from './authService.js';
import { socket } from '../services/socket.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
export const HOME = { ADMIN: '/admin', KITCHEN: '/kitchen', WAITER: '/waiter' };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    auth.me().then(setUser).catch(() => {}).finally(() => setLoading(false));
    const drop = () => setUser(null);
    window.addEventListener('mm:logout', drop);
    return () => window.removeEventListener('mm:logout', drop);
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    socket.connect();
    return () => socket.disconnect();
  }, [user]);

  const value = {
    user,
    loading,
    login: async (email, password) => {
      const u = await auth.login(email, password);
      setUser(u);
      return u;
    },
    logout: async () => {
      await auth.logout().catch(() => {});
      setUser(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
