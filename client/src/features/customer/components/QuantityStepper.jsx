import { MAX_QUANTITY } from '../context/CartContext.jsx';

export default function QuantityStepper({ value, onChange, label }) {
  return (
    <div className="c-stepper" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" aria-label="Decrease quantity" disabled={value <= 1} onClick={() => onChange(value - 1)}>−</button>
      <output>{value}</output>
      <button type="button" aria-label="Increase quantity" disabled={value >= MAX_QUANTITY} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}
