import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { webLink } from '../utils/format.js';

/** Address, hours, phone and email, with buttons for directions and booking. */
export default function VisitCard({ restaurant: r, title = 'Visit us' }) {
  const directions = webLink(r.mapLink)
    || (r.address && `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.address)}`);
  const rows = [
    ['pin', 'Find us', r.address],
    ['clock', 'Opening hours', r.openingHours],
    ['phone', 'Call us', r.phone, `tel:${r.phone}`],
    ['mail', 'Email', r.email, `mailto:${r.email}`],
  ].filter((row) => row[2]);
  return (
    <div className="c-visit-card">
      <h2>{title}</h2>
      {rows.length ? (
        <ul>
          {rows.map(([icon, label, value, href]) => (
            <li key={label}>
              <Icon name={icon} />
              <div><small>{label}</small>{href ? <a href={href}>{value}</a> : <span>{value}</span>}</div>
            </li>
          ))}
        </ul>
      ) : <p>Contact details have not been added yet. Please ask our staff.</p>}
      <div className="c-visit-actions">
        {directions && <a className="c-btn" href={directions} target="_blank" rel="noreferrer">Get directions</a>}
        <Link className="c-btn hollow" to="/reserve">Book a table</Link>
      </div>
    </div>
  );
}
