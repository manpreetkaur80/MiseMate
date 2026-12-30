export default function Stars({ value }) {
  const full = Math.round(value);
  return <span className="c-stars" role="img" aria-label={`${value} out of 5 stars`}>{'★'.repeat(full)}{'☆'.repeat(5 - full)}</span>;
}
