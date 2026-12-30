import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { webLink } from '../utils/format.js';

export const LINKS = [['/', 'Home'], ['/menu', 'Menu'], ['/reserve', 'Book a table'], ['/offers', 'Offers'], ['/my-orders', 'My orders'], ['/about', 'About'], ['/contact', 'Contact']];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { restaurant } = useSite();
  const { count } = useCart();
  const logo = webLink(restaurant.data?.logo);
  return (
    <header className="c-nav">
      <div className="c-wrap c-nav-in">
        <Link to="/" className="c-brand">{logo && <img src={logo} alt="" />}{restaurant.data?.name || 'MiseMate'}</Link>
        <button className="c-menu-toggle" aria-expanded={open} aria-controls="c-links" onClick={() => setOpen(!open)}>Pages</button>
        <nav id="c-links" className={open ? 'open' : ''} onClick={() => setOpen(false)}>
          {LINKS.map(([to, text]) => <NavLink key={to} to={to} end={to === '/'}>{text}</NavLink>)}
        </nav>
        <Link to="/cart" className="c-btn gold">Cart ({count})</Link>
      </div>
    </header>
  );
}
