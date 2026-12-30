export default function LoadingSpinner({ label = 'Loading' }) {
  return <div className="c-state" role="status"><span className="c-spinner" />{label}…</div>;
}
