import MenuBrowser from '../components/MenuBrowser.jsx';
import Gate from '../components/Gate.jsx';
import { useSite } from '../context/SiteContext.jsx';

export default function MenuPage() {
  const { menu } = useSite();
  return (
    <div className="c-wrap c-page">
      <h1>Our menu</h1>
      <Gate source={menu}>{(m) => <MenuBrowser menu={m} />}</Gate>
    </div>
  );
}
