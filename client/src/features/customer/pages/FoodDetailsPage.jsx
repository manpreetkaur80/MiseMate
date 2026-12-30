import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import FoodImage from '../components/FoodImage.jsx';
import QuantityStepper from '../components/QuantityStepper.jsx';
import Gate from '../components/Gate.jsx';
import Price from '../components/Price.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useLive } from '../hooks/useLive.js';
import { customer } from '../services/customerService.js';
import { dietLabels } from '../utils/format.js';

function Details({ item }) {
  const { add } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [added, setAdded] = useState(false);
  return (
    <div className="c-detail">
      <div className="c-arch"><FoodImage src={item.image} name={item.name} /></div>
      <div>
        <Link to={`/menu/${encodeURIComponent(item.categorySlug)}`}>{item.categoryName}</Link>
        <h1>{item.name}</h1>
        <p className="c-price"><Price item={item} /></p>
        {item.offerEndsOn && <p>Offer ends {item.offerEndsOn}</p>}
        {item.description && <p>{item.description}</p>}
        {dietLabels(item).length > 0 && <p className="c-tags">{dietLabels(item).map((l) => <span key={l}>{l}</span>)}</p>}
        {item.isAvailable ? (
          <>
            <label>Note for the kitchen (optional)
              <textarea rows="2" maxLength={200} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            <div className="c-inline">
              <QuantityStepper value={quantity} onChange={setQuantity} label={item.name} />
              <button onClick={() => { add(item, quantity, notes.trim()); setAdded(true); }}>Add to cart</button>
            </div>
            {added && <p role="status">Added to cart. <Link to="/cart">View cart</Link></p>}
          </>
        ) : <p className="c-error">{item.soldOut ? 'Sold out for now.' : 'This dish is currently unavailable.'}</p>}
      </div>
    </div>
  );
}

export default function FoodDetailsPage() {
  const { itemId } = useParams();
  const item = useLive(() => customer.menuItem(itemId), { every: 20000, key: itemId });
  return (
    <div className="c-wrap c-page">
      {item.data && item.error.includes('no longer') ? <p className="c-error">{item.error}</p>
        : <Gate source={item}>{(d) => <Details key={d.id} item={d} />}</Gate>}
      <p><Link to="/menu">Back to the menu</Link></p>
    </div>
  );
}
