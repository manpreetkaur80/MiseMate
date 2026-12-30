export const FILTERS = [
  ['ACTIVE', 'All active'], ['ACCEPTED', 'New'], ['PREPARING', 'Preparing'],
  ['READY', 'Ready'], ['DELAYED', 'Delayed'], ['SERVED', 'Served today'],
];

export default function KitchenOrderFilters({ show, onShow, search, onSearch, sort, onSort }) {
  return (
    <div className="k-filters">
      <div className="k-tabs" role="group" aria-label="Filter by status">
        {FILTERS.map(([key, text]) => (
          <button key={key} className={key === show ? '' : 'secondary'} aria-pressed={key === show} onClick={() => onShow(key)}>{text}</button>
        ))}
      </div>
      <input type="search" value={search} onChange={(e) => onSearch(e.target.value)}
        placeholder="Search order, table or dish" aria-label="Search order, table or dish" />
      <select value={sort} onChange={(e) => onSort(e.target.value)} aria-label="Sort by order time">
        <option value="oldest">Oldest first</option>
        <option value="newest">Newest first</option>
      </select>
    </div>
  );
}
