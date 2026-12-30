import FeaturedDishes from './FeaturedDishes.jsx';
import { recommend } from '../utils/recommend.js';

/** Personal picks from this device's orders. Guests with no orders see bestsellers when `fallback` is set. */
export default function Recommendations({ orders, menu, fallback = false }) {
  const { again, forYou, popular } = recommend(orders, menu);
  return (
    <>
      <FeaturedDishes title="Order again" items={again} />
      <FeaturedDishes title="Recommended for you" items={forYou} />
      {fallback && !again.length && !forYou.length && (
        <FeaturedDishes title={popular.length ? 'Popular with our guests' : 'From our menu'}
          items={popular.length ? popular : menu.items.filter((i) => i.isAvailable).slice(0, 4)} />
      )}
    </>
  );
}
