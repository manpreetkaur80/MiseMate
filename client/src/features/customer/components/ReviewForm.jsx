import { useState } from 'react';
import Stars from './Stars.jsx';
import { customer } from '../services/customerService.js';

export default function ReviewForm({ token, review, onSaved }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (review) return <p>Your review: <Stars value={review.rating} /> {review.comment}</p>;

  async function submit(e) {
    e.preventDefault();
    if (!rating) return setError('Choose a star rating.');
    setBusy(true); setError('');
    try {
      await customer.review(token, { rating, comment });
      await onSaved();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      <h2>Rate your meal</h2>
      <div className="c-inline" role="group" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} className="c-link c-star" aria-label={`${n} stars`} aria-pressed={rating === n} onClick={() => setRating(n)}>
            {n <= rating ? '★' : '☆'}
          </button>
        ))}
      </div>
      <label>Comment (optional)<textarea rows="3" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
      <small>Your first name is shown with the review.</small>
      {error && <p className="c-error" role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Sending…' : 'Submit review'}</button>
    </form>
  );
}
