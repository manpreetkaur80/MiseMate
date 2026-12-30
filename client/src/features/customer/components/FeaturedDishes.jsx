import FoodCard from './FoodCard.jsx';

export default function FeaturedDishes({ title, items, action }) {
  if (!items.length) return null;
  return (
    <section className="c-section">
      <div className="c-section-head"><h2>{title}</h2>{action}</div>
      <div className="c-grid">{items.map((i) => <FoodCard key={i.id} item={i} />)}</div>
    </section>
  );
}
