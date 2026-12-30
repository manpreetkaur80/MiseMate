import { Link, useLocation } from 'react-router-dom';
import CartItem from '../components/CartItem.jsx';
import OrderSummary, { estimate } from '../components/OrderSummary.jsx';
import Gate from '../components/Gate.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSite } from '../context/SiteContext.jsx';

export default function CartPage() {
  const { lines, subtotal, ready, saved } = useCart();
  const { menu, restaurant } = useSite();
  const skipped = useLocation().state?.skipped ?? [];
  return (
    <div className="c-wrap c-page">
      <h1>Your cart</h1>
      {skipped.length > 0 && <p className="c-error" role="status">Not added from your earlier order: {skipped.join(', ')}.</p>}
      {!lines.length ? <div className="c-state"><p>Your cart is empty.</p><Link className="c-btn" to="/menu">Browse the menu</Link></div> : (
        <Gate source={menu}>{() => (
          <div className="c-split">
            <ul className="c-lines">{lines.map((l) => <CartItem key={l.id} line={l} />)}</ul>
            <aside className="c-panel">
              <OrderSummary {...estimate(subtotal, restaurant.data?.taxPercent)} saved={saved} />
              {ready ? <Link className="c-btn" to="/checkout">Go to checkout</Link> : <p className="c-error">Remove unavailable dishes to continue.</p>}
              <Link to="/menu">Add more dishes</Link>
            </aside>
          </div>
        )}</Gate>
      )}
    </div>
  );
}
