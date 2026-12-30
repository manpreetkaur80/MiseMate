import Gate from '../components/Gate.jsx';
import VisitCard from '../components/VisitCard.jsx';
import { useSite } from '../context/SiteContext.jsx';

export default function ContactPage() {
  const { restaurant } = useSite();
  return (
    <div className="c-wrap c-page c-narrow">
      <h1>Contact and location</h1>
      <Gate source={restaurant}>{(r) => <VisitCard restaurant={r} title={r.name} />}</Gate>
    </div>
  );
}
