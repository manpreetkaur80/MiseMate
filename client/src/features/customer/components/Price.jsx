import { money } from '../utils/format.js';

/** Today's price, with the old price struck through while an offer runs. */
export default function Price({ item }) {
  if (!item.originalPrice) return <strong>{money(item.price)}</strong>;
  return (
    <span className="c-price-offer">
      <s>{money(item.originalPrice)}</s> <strong>{money(item.price)}</strong> <em>{item.offerPercent}% off</em>
    </span>
  );
}
