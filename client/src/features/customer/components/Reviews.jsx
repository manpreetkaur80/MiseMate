import Stars from './Stars.jsx';
import { useLive } from '../hooks/useLive.js';
import { customer } from '../services/customerService.js';

export default function Reviews() {
  const { data } = useLive(customer.reviews, { every: 30000 });
  return (
    <section className="c-section">
      <h2>Guest reviews</h2>
      {!data?.count ? <p>No reviews yet. After your food is served, you can rate it from your order tracking page.</p> : (
        <>
          <p><Stars value={data.average} /> {data.average} from {data.count} {data.count === 1 ? 'review' : 'reviews'}</p>
          <div className="c-grid">
            {data.reviews.slice(0, 6).map((r) => (
              <article className="c-panel" key={r.id}>
                <Stars value={r.rating} />
                {r.comment && <p>{r.comment}</p>}
                <small>{r.name}</small>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
