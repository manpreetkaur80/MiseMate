export default function KitchenNotification({ notices, onDismiss }) {
  return (
    <div className="k-notices" aria-live="assertive">
      {notices.map((n) => (
        <div key={n.id} className={`k-notice k-notice-${n.tone}`}>
          <span>{n.text}</span>
          <button className="small secondary" onClick={() => onDismiss(n.id)}>OK</button>
        </div>
      ))}
    </div>
  );
}
