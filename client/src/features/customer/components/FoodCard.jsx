import { Link } from 'react-router-dom';
import FoodImage from './FoodImage.jsx';
import QuantityStepper from './QuantityStepper.jsx';
import Price from './Price.jsx';
import { useCart } from '../context/CartContext.jsx';
import { dietLabels } from '../utils/format.js';

export default function FoodCard({ item }) {
  const { lines, add, update, remove } = useCart();
  const line = lines.find((l) => l.id === item.id);
  return (
    <article className={`c-food${item.isAvailable ? '' : ' is-off'}`}>
      <Link to={`/menu/item/${item.id}`} className="c-food-pic"><FoodImage src={item.image} name={item.name} /></Link>
      <div className="c-food-body">
        <h3><Link to={`/menu/item/${item.id}`}>{item.name}</Link></h3>
        {item.description && <p className="c-clamp">{item.description}</p>}
        {dietLabels(item).length > 0 && <p className="c-tags">{dietLabels(item).map((l) => <span key={l}>{l}</span>)}</p>}
        <div className="c-food-foot">
          <Price item={item} />
          {!item.isAvailable ? <span className="c-sold">{item.soldOut ? 'Sold out' : 'Unavailable'}</span>
            : line ? (
              <div className="c-inline">
                <QuantityStepper value={line.quantity} label={item.name} onChange={(quantity) => update(item.id, { quantity })} />
                <button className="c-link" onClick={() => remove(item.id)}>Remove</button>
              </div>
            ) : <button onClick={() => add(item)}>Add to cart</button>}
        </div>
      </div>
    </article>
  );
}
