import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import ReadyNotifier from './ReadyNotifier.jsx';
import { SiteProvider } from '../context/SiteContext.jsx';
import { CartProvider } from '../context/CartContext.jsx';
import { write } from '../utils/storage.js';
import '../styles/customer.css';

const FONTS = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;600;700&display=swap';

export default function CustomerLayout() {
  const { pathname, search } = useLocation();
  // A table QR code opens any customer page with ?table=<qrToken>.
  const qr = new URLSearchParams(search).get('table');
  if (qr) write('misemate.table', qr, 'sessionStorage');
  useEffect(() => {
    // Added once. If the site is offline the fallback fonts are used.
    if (document.querySelector(`link[href="${FONTS}"]`)) return;
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: FONTS }));
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <SiteProvider>
      <CartProvider>
        <div className="cx">
          <Navbar />
          <main><Outlet /></main>
          <Footer />
          <ReadyNotifier />
        </div>
      </CartProvider>
    </SiteProvider>
  );
}
