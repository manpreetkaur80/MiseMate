import { Link } from 'react-router-dom';
import FoodImage from './FoodImage.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { money } from '../utils/format.js';
import '../styles/offers.css';

// Each dish is [name on the menu, quantity]. Photos come from the matching menu item.
const combo = (name, was, price, dishes, note = '') => ({ name, was, price, dishes, note });

const NEW_YEAR = [
  combo('New Year Celebration Combo', 900, 799, [['Paneer Tikka', 1], ['Veg Biryani', 1], ['Masala Chhaas', 2], ['Gulab Jamun', 2]], 'For couples or two friends'),
  combo('New Year Family Party Pack', 1460, 1249, [['Kadai Paneer', 1], ['Dal Makhani', 1], ['Veg Biryani', 1], ['Butter Roti', 4], ['Sweet Lassi', 2], ['Kheer', 2]], 'For family celebrations'),
  combo('Midnight Munchies Pack', 760, 649, [['Paneer Tikka', 1], ['Crispy Corn', 1], ['Hara Bhara Kebab', 1], ['Garlic Bread', 1]], 'For friends and party groups'),
  combo('New Year Solo Feast', 580, 499, [['Paneer Handi', 1], ['Tandoori Roti', 2], ['Sweet Lassi', 1], ['Gulab Jamun', 1]], 'A feast for one'),
];

const REGULAR = [
  combo('Desi Meal Combo', 560, 499, [['Kadai Paneer', 1], ['Butter Roti', 2], ['Jeera Rice', 1]]),
  combo('Biryani Lover Combo', 460, 399, [['Veg Biryani', 1], ['Masala Chhaas', 1], ['Kheer', 1]]),
  combo('Starter Party Combo', 460, 399, [['Paneer Tikka', 1], ['Crispy Corn', 1]]),
  combo('Royal Dinner Combo', 860, 749, [['Paneer Butter Masala', 1], ['Dal Makhani', 1], ['Tandoori Roti', 4], ['Jeera Rice', 1]]),
  combo('Family Feast Combo', 1300, 1099, [['Paneer Butter Masala', 1], ['Dal Makhani', 1], ['Butter Roti', 4], ['Jeera Rice', 1], ['Kheer', 2], ['Masala Chhaas', 2]]),
];

const DEALS = [
  ['Lunch Special', '10% off orders above ₹499'],
  ['Dessert Treat', 'Free Gulab Jamun on orders above ₹799'],
  ['Friends’ Feast', '10% off when you buy 2 starters'],
  ['Couple’s Treat', 'Special meal for two at ₹599'],
  ['Family Sunday', '15% off orders above ₹1,499'],
  ['Happy Hours', '10% off selected beverages'],
  ['First Order Special', '₹50 off your first order above ₹399'],
  ['Repeat Customer Reward', '₹50 coupon for your next order above ₹499'],
];

// New Year offers disappear on their own once 31 December 2026 is over (device time).
const NEW_YEAR_END = new Date(2027, 0, 1);

export default function ComboOffers() {
  const { menu } = useSite();
  const items = menu.data?.items ?? [];
  const find = (name) => items.find((i) => i.name.trim().toLowerCase() === name.toLowerCase());

  const Poster = ({ c, hero }) => (
    <article className={`ofr-card${hero ? ' is-hero' : ''}`}>
      <div className="ofr-photos">
        {c.dishes.slice(0, 3).map(([name]) => <FoodImage key={name} src={find(name)?.image} name={name} />)}
        <span className="ofr-save">Save {money(c.was - c.price)}</span>
      </div>
      <div className="ofr-body">
        <h3>{c.name}</h3>
        {c.note && <p className="ofr-note">{c.note}</p>}
        <ul>
          {c.dishes.map(([name, qty]) => {
            const item = find(name);
            const label = qty > 1 ? `${qty} × ${name}` : name;
            return <li key={name}>{item ? <Link to={`/menu/item/${item.id}`}>{label}</Link> : label}</li>;
          })}
        </ul>
        <p className="ofr-price"><strong>{money(c.price)}</strong> <s>{money(c.was)}</s></p>
      </div>
    </article>
  );
  // Called as a function so photos are not reloaded on every menu refresh.
  const card = (c, hero) => <div key={c.name} className={hero ? 'ofr-wide' : 'ofr-cell'}>{Poster({ c, hero })}</div>;

  return (
    <>
      <p className="ofr-how">Tell your server which offer you want before ordering. Adding dishes to the online cart charges the normal menu price. Taxes are extra.</p>

      {new Date() < NEW_YEAR_END && (
        <section className="ofr-ny" aria-labelledby="ofr-ny-title">
          <header>
            <h2 id="ofr-ny-title">Welcome 2027</h2>
            <p>New Year’s Eve feasts, on 31 December 2026 only. Subject to availability.</p>
          </header>
          <div className="ofr-grid">{NEW_YEAR.map((c, i) => card(c, i === 0))}</div>
        </section>
      )}

      <section className="c-section">
        <h2>Everyday combos</h2>
        <div className="ofr-grid">{REGULAR.map((c) => card(c))}</div>
      </section>

      <section className="c-section">
        <h2>More ways to save</h2>
        <dl className="ofr-deals">
          {DEALS.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}
        </dl>
        <p className="ofr-note">Ask our staff about timings and conditions.</p>
      </section>
    </>
  );
}
