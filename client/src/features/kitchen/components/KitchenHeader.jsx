export default function KitchenHeader({ title, live, onRefresh, sound, onToggleSound }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        <p className={`k-live ${live ? 'on' : 'off'}`} role="status">
          {live ? 'Live updates on' : 'Live updates off. Checking every 5 seconds.'}
        </p>
      </div>
      <div className="row">
        <button className="secondary" aria-pressed={sound} onClick={onToggleSound}>Sound {sound ? 'on' : 'off'}</button>
        <button className="secondary" onClick={onRefresh}>Refresh</button>
      </div>
    </header>
  );
}
