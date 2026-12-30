export default function SearchBar({ value, onChange }) {
  return <input type="search" className="c-search" placeholder="Search dishes" aria-label="Search dishes" value={value} onChange={(e) => onChange(e.target.value)} />;
}
