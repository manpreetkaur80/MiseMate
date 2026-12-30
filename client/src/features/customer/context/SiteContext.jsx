import { createContext, useContext } from 'react';
import { customer } from '../services/customerService.js';
import { useLive } from '../hooks/useLive.js';

const SiteContext = createContext(null);
export const useSite = () => useContext(SiteContext);

/** Restaurant details and the Admin-managed menu, shared by every customer page. */
export function SiteProvider({ children }) {
  const restaurant = useLive(customer.restaurant, { every: 60000 });
  const menu = useLive(customer.menu, { every: 20000 });
  return <SiteContext.Provider value={{ restaurant, menu }}>{children}</SiteContext.Provider>;
}
