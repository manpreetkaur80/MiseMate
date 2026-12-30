import { useState } from 'react';

export const money = (n) => (n == null ? 'Unknown' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n));
export const when = (d) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
export const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '—');
export const label = (s) => String(s).replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

export function Page({ title, subtitle, actions, load, children }) {
  return (
    <>
      <header className="page-head">
        <div><h1>{title}</h1>{subtitle && <p className="muted">{subtitle}</p>}</div>
        <div className="row">{actions}</div>
      </header>
      {load?.error && <p className="error">{load.error} <button className="small secondary" onClick={load.reload}>Retry</button></p>}
      {load && load.data === null ? (!load.error && <p className="state">Loading…</p>) : children()}
    </>
  );
}

export const Card = ({ title, children }) => <section className="card">{title && <h2>{title}</h2>}{children}</section>;
export const Badge = ({ tone = '', children }) => <span className={`badge ${tone}`}>{children}</span>;
export const Stat = ({ name, value, note }) => (
  <div className="card stat"><span className="muted">{name}</span><strong>{value}</strong>{note && <small className="muted">{note}</small>}</div>
);
export const DemoNote = ({ show }) => show && <p className="notice">Includes demo data. These are sample orders, not real sales.</p>;

export function Table({ head, rows, empty = 'Nothing here yet.' }) {
  if (!rows.length) return <p className="state">{empty}</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(([key, ...cells]) => <tr key={key}>{cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** Horizontal bars. data: [{ name, value, text }] */
export function Bars({ data, empty = 'No data for this period.' }) {
  if (!data.length) return <p className="state">{empty}</p>;
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="bars">
      {data.map((d) => (
        <li key={d.name}><span>{d.name}</span><i style={{ '--w': `${(d.value / max) * 100}%` }} /><b>{d.text ?? d.value}</b></li>
      ))}
    </ul>
  );
}

/**
 * fields: [{ name, label, type, options: [[value, text]], required, min, step }]
 * onSubmit receives the values; a thrown error is shown and the form stays filled.
 */
export function Form({ fields, initial = {}, onSubmit, submit = 'Save', onCancel }) {
  const blank = () => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? (f.type === 'checkbox' ? Boolean(f.default) : f.default ?? '')]));
  const [values, setValues] = useState(blank);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  async function handle(e) {
    e.preventDefault();
    setBusy(true); setError(''); setDone('');
    try {
      await onSubmit(values);
      setValues(blank());
      setDone('Saved.');
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <form className="form" onSubmit={handle}>
      {fields.map((f) => {
        const props = {
          name: f.name, required: f.required, value: values[f.name],
          onChange: (e) => setValues({ ...values, [f.name]: f.type === 'checkbox' ? e.target.checked : e.target.value }),
        };
        if (f.type === 'checkbox') return <label key={f.name} className="check"><input type="checkbox" {...props} value="on" checked={values[f.name]} />{f.label}</label>;
        return (
          <label key={f.name}>{f.label}
            {f.type === 'select' ? (
              <select {...props}><option value="">Choose…</option>{f.options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            ) : f.type === 'textarea' ? <textarea rows="2" {...props} />
              : <input {...props} type={f.type || 'text'} min={f.min} step={f.step ?? (f.type === 'number' ? 'any' : undefined)} />}
          </label>
        );
      })}
      {error && <p className="error full" role="alert">{error}</p>}
      <div className="row full">
        <button disabled={busy}>{busy ? 'Saving…' : submit}</button>
        {onCancel && <button type="button" className="secondary" onClick={onCancel}>Cancel</button>}
        {done && <span className="muted">{done}</span>}
      </div>
    </form>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="card modal">
        <div className="page-head"><h2>{title}</h2><button className="small secondary" onClick={onClose}>Close</button></div>
        {children}
      </div>
    </div>
  );
}

/** One id per attempt, kept until it succeeds so retries are not counted twice. */
export function useRequestId() {
  const [id, setId] = useState(() => crypto.randomUUID());
  return [id, () => setId(crypto.randomUUID())];
}
