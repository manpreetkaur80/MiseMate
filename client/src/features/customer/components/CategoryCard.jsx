import { Link } from 'react-router-dom';
import FoodImage from './FoodImage.jsx';

export default function CategoryCard({ category, count }) {
  return (
    <Link to={`/menu/${encodeURIComponent(category.slug)}`} className="c-category">
      <FoodImage src={category.image} name={category.name} />
      <strong>{category.name}</strong>
      <span>{count} {count === 1 ? 'dish' : 'dishes'}</span>
    </Link>
  );
}
