export default function Feedback({ data, error, empty }) {
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;
  if (Array.isArray(data) && !data.length) return <p className="muted">{empty}</p>;
  return null;
}
