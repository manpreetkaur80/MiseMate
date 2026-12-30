import { Link } from 'react-router-dom';
import FoodImage from './FoodImage.jsx';
import QuantityStepper from './QuantityStepper.jsx';
import { useCart } from '../context/CartContext.jsx';
import { money } from '../utils/format.js';

export default function CartItem({ line }) {
  const { update, remove } = useCart();
  return (
    <li className="c-line">
      <FoodImage src={line.item?.image} name={line.name} />
      <div>
        <h3>{line.item ? <Link to={`/menu/item/${line.id}`}>{line.name}</Link> : line.name}</h3>
        {line.problem ? <p className="c-error">{line.problem}. Remove it to continue.</p> : line.item && <p>{money(line.item.price)} each</p>}
        <input aria-label={`Note for ${line.name}`} placeholder="Note for the kitchen (optional)" maxLength={200}
          value={line.notes} onChange={(e) => update(line.id, { notes: e.target.value })} />
        <div className="c-inline">
          <QuantityStepper value={line.quantity} label={line.name} onChange={(quantity) => update(line.id, { quantity })} />
          <button className="c-link" onClick={() => remove(line.id)}>Remove</button>
        </div>
      </div>
      <strong>{line.item && !line.problem ? money(line.item.price * line.quantity) : ''}</strong>
    </li>
  );
}
