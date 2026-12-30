import { Link, useParams } from 'react-router-dom';
import MenuBrowser from '../components/MenuBrowser.jsx';
import Gate from '../components/Gate.jsx';
import { useSite } from '../context/SiteContext.jsx';

export default function CategoryPage() {
  const { categorySlug } = useParams();
  const { menu } = useSite();
  return (
    <div className="c-wrap c-page">
      <Gate source={menu}>{(m) => {
        const category = m.categories.find((c) => c.slug === categorySlug);
        if (!category) return <div className="c-state"><p>That category is not on the menu.</p><Link className="c-btn" to="/menu">See the full menu</Link></div>;
        return (
          <>
            <h1>{category.name}</h1>
            {category.description && <p>{category.description}</p>}
            <MenuBrowser key={categorySlug} menu={m} categorySlug={categorySlug} />
          </>
        );
      }}</Gate>
    </div>
  );
}
