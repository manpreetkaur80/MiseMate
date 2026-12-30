import { Link } from 'react-router-dom';
import ComboOffers from '../components/ComboOffers.jsx';
import FoodCard from '../components/FoodCard.jsx';
import Gate from '../components/Gate.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { isOffer } from '../utils/format.js';

export default function OffersPage() {
  const { menu } = useSite();
  return (
    <div className="c-wrap c-page">
      <h1>Offers and specials</h1>
      <ComboOffers />
      <Gate source={menu}>{(m) => {
        const offers = m.items.filter(isOffer);
        return offers.length ? <div className="c-grid">{offers.map((i) => <FoodCard key={i.id} item={i} />)}</div>
          : <div className="c-state"><p>There are no single-dish specials right now.</p><Link className="c-btn" to="/menu">Browse the menu</Link></div>;
      }}</Gate>
    </div>
  );
}
