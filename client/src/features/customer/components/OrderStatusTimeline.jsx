// Values match server/src/shared/constants/orderStatus.js
const STEPS = [
  ['PLACED', 'Order placed', 'We have your order.'],
  ['ACCEPTED', 'Accepted', 'The restaurant has confirmed it.'],
  ['PREPARING', 'Preparing', 'The kitchen is cooking.'],
  ['READY', 'Ready', 'A waiter will bring it over.'],
  ['SERVED', 'Served', 'Enjoy your meal.'],
];

export default function OrderStatusTimeline({ status }) {
  if (status === 'CANCELLED') return <p className="c-cancelled" role="status">This order was cancelled. Please speak to a waiter if you did not expect this.</p>;
  const now = STEPS.findIndex(([s]) => s === status);
  return (
    <ol className="c-timeline" aria-live="polite">
      {STEPS.map(([key, title, text], i) => (
        <li key={key} className={i < now || status === 'SERVED' ? 'done' : i === now ? 'now' : ''} aria-current={i === now ? 'step' : undefined}>
          <strong>{title}</strong>{i === now && <span>{text}</span>}
        </li>
      ))}
    </ol>
  );
}
