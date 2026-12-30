// Simple rules (not AI): what was ordered before, the same categories and diet labels, then bestsellers.
import { findDish } from './history.js';

const MEATLESS = /^(veg|vegetarian|vegan|jain)$/i;
const meatless = (dish) => dish.dietaryLabels.some((l) => MEATLESS.test(l));

export function recommend(orders, menu) {
  const counts = new Map();
  for (const o of orders.filter((x) => x.status !== 'CANCELLED')) {
    for (const line of o.items) {
      const dish = findDish(o.token, line, menu.items);
      if (dish) counts.set(dish, (counts.get(dish) || 0) + line.quantity);
    }
  }
  const eaten = [...counts.keys()];
  const vegOnly = eaten.length > 0 && eaten.every(meatless);
  const open = menu.items.filter((i) => i.isAvailable && (!vegOnly || meatless(i)));
  const score = (dish) => [...counts].reduce((sum, [d, n]) => sum
    + (d.categoryId === dish.categoryId ? 2 * n : 0)
    + (d.dietaryLabels.some((l) => dish.dietaryLabels.includes(l)) ? n : 0), 0)
    + (menu.popular.includes(dish.id) ? 1 : 0);

  return {
    again: eaten.filter((d) => d.isAvailable).sort((a, b) => counts.get(b) - counts.get(a)).slice(0, 4),
    forYou: open.filter((i) => !counts.has(i)).map((i) => [i, score(i)]).filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1]).slice(0, 4).map(([i]) => i),
    popular: menu.popular.map((id) => open.find((i) => i.id === id)).filter(Boolean).slice(0, 4),
  };
}
