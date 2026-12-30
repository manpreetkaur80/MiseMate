import { Link } from 'react-router-dom';
import Gate from '../components/Gate.jsx';
import VisitCard from '../components/VisitCard.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { ABOUT } from './aboutContent.js';

// A photo that fails to load is hidden, leaving the coloured box behind it.
const hide = (e) => { e.currentTarget.style.visibility = 'hidden'; };
const Photo = ({ src, alt }) => <img src={src} alt={alt} loading="lazy" onError={hide} />;

export default function AboutPage() {
  const { restaurant } = useSite();
  return (
    <div className="c-wrap c-page c-about">
      <Gate source={restaurant}>{(r) => (
        <>
          <header className="c-about-banner">
            <Photo {...ABOUT.banner} />
            <div>
              <small>{ABOUT.eyebrow}</small>
              <h1>About {r.name}</h1>
              <p>{ABOUT.intro}</p>
            </div>
          </header>

          <section className="c-section c-about-story">
            <div>
              <h2>{ABOUT.story.title}</h2>
              {r.description && <p>{r.description}</p>}
              {ABOUT.story.paragraphs.map((text) => <p key={text}>{text}</p>)}
              <Link className="c-btn" to="/menu">Explore menu</Link>
            </div>
            <figure><Photo {...ABOUT.story.image} /></figure>
          </section>

          <section className="c-section c-about-values">
            {ABOUT.values.map((v) => <div key={v.title}><h3>{v.title}</h3><p>{v.text}</p></div>)}
          </section>

          <section className="c-section">
            <h2>{ABOUT.galleryTitle}</h2>
            <div className="c-about-gallery">
              {ABOUT.gallery.map((g) => <figure key={g.src}><Photo src={g.src} alt={g.caption} /><figcaption>{g.caption}</figcaption></figure>)}
            </div>
          </section>

          <section className="c-section">
            <h2>{ABOUT.stepsTitle}</h2>
            <ol className="c-about-steps">
              {ABOUT.steps.map((step, i) => <li key={step}><b>{i + 1}</b>{step}</li>)}
            </ol>
          </section>

          <section className="c-section c-narrow"><VisitCard restaurant={r} /></section>
        </>
      )}</Gate>
    </div>
  );
}
