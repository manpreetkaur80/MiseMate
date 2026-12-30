import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import FoodCard from './FoodCard.jsx';
import SearchBar from './SearchBar.jsx';
import { dietLabels } from '../utils/format.js';

/** Search and filters, used by the full menu and by each category page. */
export default function MenuBrowser({ menu, categorySlug }) {
  const [query, setQuery] = useState('');
  const [diet, setDiet] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sort, setSort] = useState('name');

  const q = query.trim().toLowerCase();
  const diets = [...new Set(menu.items.flatMap(dietLabels))].sort();
  const shown = menu.items
    .filter((i) => (!categorySlug || i.categorySlug === categorySlug)
      && (!q || `${i.name} ${i.description} ${i.categoryName}`.toLowerCase().includes(q))
      && (!diet || i.dietaryLabels.includes(diet))
      && (!onlyAvailable || i.isAvailable))
    .sort((a, b) => (sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : a.name.localeCompare(b.name)));

  return (
    <>
      <nav className="c-chips" aria-label="Categories">
        <NavLink to="/menu" end>All</NavLink>
        {menu.categories.map((c) => <NavLink key={c.id} to={`/menu/${encodeURIComponent(c.slug)}`}>{c.name}</NavLink>)}
      </nav>
      <div className="c-filters">
        <SearchBar value={query} onChange={setQuery} />
        {diets.length > 0 && (
          <select aria-label="Dietary filter" value={diet} onChange={(e) => setDiet(e.target.value)}>
            <option value="">All diets</option>{diets.map((d) => <option key={d}>{d}</option>)}
          </select>
        )}
        <select aria-label="Sort dishes" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="name">Sort by name</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option>
        </select>
        <label className="c-check"><input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} />Available only</label>
      </div>
      {shown.length ? <div className="c-grid">{shown.map((i) => <FoodCard key={i.id} item={i} />)}</div>
        : <p className="c-state">{menu.items.length ? 'No dishes match. Try another search or filter.' : 'The menu is being prepared. Please check back soon.'}</p>}
    </>
  );
}
