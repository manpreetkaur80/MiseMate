import LoadingSpinner from './LoadingSpinner.jsx';

/** Shows loading or error until a useLive() result has data, then renders children(data). */
export default function Gate({ source, children }) {
  if (source.data !== null) return children(source.data);
  if (!source.error) return <LoadingSpinner />;
  return (
    <div className="c-state" role="alert">
      <p>{source.error}</p>
      <button onClick={source.reload}>Try again</button>
    </div>
  );
}
