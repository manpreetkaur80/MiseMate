import { Link } from 'react-router-dom';
import { LINKS } from './Navbar.jsx';
import SocialLinks from './SocialLinks.jsx';
import Icon from './Icon.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { read } from '../utils/storage.js';

export default function Footer() {
  const r = useSite().restaurant.data;
  const recent = read('misemate.orders', [])[0];
  const name = r?.name || 'MiseMate';
  return (
    <footer className="c-footer">
      <div className="c-wrap">
        <div className="c-footer-top">
          <h2>Hungry? Your table is waiting.</h2>
          <div>
            <Link className="c-btn" to="/menu">Order now</Link>
            <Link className="c-btn hollow" to="/reserve">Book a table</Link>
          </div>
        </div>
        <div className="c-footer-cols">
          <div>
            <h3>{name}</h3>
            <p>Freshly cooked, served at your table.</p>
            <SocialLinks social={r?.social} />
          </div>
          <nav aria-label="Footer">
            <h4>Explore</h4>
            <ul>
              {LINKS.map(([to, text]) => <li key={to}><Link to={to}>{text}</Link></li>)}
              {recent && <li><Link to={`/track-order/${recent}`}>Track my order</Link></li>}
            </ul>
          </nav>
          <div>
            <h4>Contact</h4>
            {r?.address && <p><Icon name="pin" />{r.address}</p>}
            {r?.openingHours && <p><Icon name="clock" />{r.openingHours}</p>}
            {r?.phone && <p><Icon name="phone" /><a href={`tel:${r.phone}`}>{r.phone}</a></p>}
            {r?.email && <p><Icon name="mail" /><a href={`mailto:${r.email}`}>{r.email}</a></p>}
          </div>
        </div>
        <p className="c-footer-end">© {new Date().getFullYear()} {name}</p>
      </div>
    </footer>
  );
}
