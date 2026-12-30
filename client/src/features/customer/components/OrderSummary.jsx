import { money, roundMoney } from '../utils/format.js';

/** Tax estimate uses the same rounding as the server, which has the final say. */
export const estimate = (subtotal, taxPercent = 0) => {
  const tax = roundMoney((subtotal * taxPercent) / 100);
  return { subtotal, tax, total: roundMoney(subtotal + tax) };
};

export default function OrderSummary({ subtotal, tax, discount = 0, total, saved = 0 }) {
  return (
    <dl className="c-totals">
      <dt>Subtotal</dt><dd>{money(subtotal)}</dd>
      {tax > 0 && <><dt>Tax</dt><dd>{money(tax)}</dd></>}
      {discount > 0 && <><dt>Discount</dt><dd>−{money(discount)}</dd></>}
      <dt className="big">Total</dt><dd className="big">{money(total)}</dd>
      {saved > 0 && <><dt className="c-saved">You saved (before tax)</dt><dd className="c-saved">{money(saved)}</dd></>}
    </dl>
  );
}
