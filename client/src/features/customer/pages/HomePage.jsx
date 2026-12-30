import { Link } from 'react-router-dom';
import ScrollStory from '../story/ScrollStory.jsx';
import FeaturedDishes from '../components/FeaturedDishes.jsx';
import CategoryCard from '../components/CategoryCard.jsx';
import Gate from '../components/Gate.jsx';
import Recommendations from '../components/Recommendations.jsx';
import Reviews from '../components/Reviews.jsx';
import VisitCard from '../components/VisitCard.jsx';
import { useOrderHistory } from '../hooks/useOrderHistory.js';
import { useSite } from '../context/SiteContext.jsx';
import { isFeatured, isOffer } from '../utils/format.js';

export default function HomePage() {
  const { restaurant, menu } = useSite();
  const history = useOrderHistory();
  return (
    <Gate source={restaurant}>{(r) => {
      const items = menu.data?.items ?? [];
      const available = items.filter((i) => i.isAvailable);
      const featured = items.filter(isFeatured);
      const popular = (menu.data?.popular ?? []).map((id) => items.find((i) => i.id === id)).filter(Boolean);
      const offers = items.filter(isOffer);
      return (
        <>
          <ScrollStory restaurant={r} dish={[...offers, ...featured, ...popular, ...available].find((i) => i.isAvailable)} />
          <div className="c-wrap">
            <Gate source={menu}>{(m) => (
              <>
                {history.data?.length > 0 && <Recommendations orders={history.data} menu={m} />}
                <FeaturedDishes title={featured.length ? 'Chef’s recommendations' : 'From our kitchen'}
                  items={(featured.length ? featured : available).slice(0, 4)} action={<Link to="/menu">See the full menu</Link>} />
                {m.categories.length > 0 && (
                  <section className="c-section">
                    <h2>Explore the menu</h2>
                    <div className="c-grid small">
                      {m.categories.map((c) => <CategoryCard key={c.id} category={c} count={items.filter((i) => i.categoryId === c.id).length} />)}
                    </div>
                  </section>
                )}
                <FeaturedDishes title="Popular with our guests" items={popular.slice(0, 4)} />
                <FeaturedDishes title="Special offers" items={offers.slice(0, 4)} action={<Link to="/offers">All offers</Link>} />
              </>
            )}</Gate>
            <Reviews />
            <section className="c-section c-visit">
              <div className="c-about-card">
                <small>Our story</small>
                <h2>About us</h2>
                <p>{r.description || 'A dine-in restaurant where you can order from your table.'}</p>
                <ol>
                  <li><b>1</b>Choose your dishes on your phone</li>
                  <li><b>2</b>Follow your order from the kitchen</li>
                  <li><b>3</b>Pay at your table when you finish</li>
                </ol>
                <Link className="c-btn" to="/about">Read more</Link>
              </div>
              <VisitCard restaurant={r} />
            </section>
          </div>
        </>
      );
    }}</Gate>
  );
}
