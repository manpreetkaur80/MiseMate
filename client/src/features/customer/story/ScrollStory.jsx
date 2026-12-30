import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import DishArt from './DishArt.jsx';
import { STORY } from './story.js';
import Price from '../components/Price.jsx';
import { useCart } from '../context/CartContext.jsx';
import './story.css';

const COUNT = STORY.scenes.length;
const clamp = (n) => Math.min(1, Math.max(0, n));
/** 0 before `from`, 1 after `to`, smooth in between. */
const ease = (p, from, to) => { const t = clamp((p - from) / (to - from)); return t * t * (3 - 2 * t); };

function OrderCard({ dish }) {
  const { lines, add } = useCart();
  const inCart = dish && lines.some((l) => l.id === dish.id);
  return (
    <div className="story-card">
      {dish ? (
        <>
          <small>Today at our table</small>
          <h3>{dish.name}</h3>
          <Price item={dish} />
          {inCart ? <Link className="c-btn" to="/cart">View cart</Link> : <button onClick={() => add(dish)}>Add to cart</button>}
          <Link to="/menu">See the full menu</Link>
        </>
      ) : <Link className="c-btn" to="/menu">Order now</Link>}
    </div>
  );
}

/** A tall section whose screen stays put while scrolling drives the scene. */
export default function ScrollStory({ restaurant, dish }) {
  const root = useRef(null);
  const [scene, setScene] = useState(0);
  const tone = STORY.scenes[scene].tone;

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = 0;
      const el = root.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const p = clamp(-box.top / Math.max(1, box.height - window.innerHeight));
      const set = (name, value) => el.style.setProperty(name, value.toFixed(4));
      set('--p', p);
      set('--wave', ease(p, 0.1, 0.27));
      set('--board', ease(p, 0.14, 0.3) * (1 - ease(p, 0.38, 0.45)) + ease(p, 0.57, 0.66) * (1 - ease(p, 0.76, 0.84)));
      set('--explode', ease(p, 0.39, 0.49) * (1 - ease(p, 0.55, 0.62)));
      set('--side', ease(p, 0.59, 0.67) * (1 - ease(p, 0.77, 0.85)));
      set('--lift', ease(p, 0.64, 0.73) * (1 - ease(p, 0.77, 0.83)));
      set('--away', ease(p, 0.8, 0.9));
      setScene(Math.min(COUNT - 1, Math.floor(p * COUNT)));
      // The navigation bar takes the colour of the scene while the story is on screen.
      document.documentElement.dataset.scene = box.bottom > 120 ? STORY.scenes[Math.min(COUNT - 1, Math.floor(p * COUNT))].tone : '';
    };
    const queue = () => { frame ||= requestAnimationFrame(draw); };
    draw();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      delete document.documentElement.dataset.scene;
    };
  }, []);

  return (
    <section ref={root} className="story" aria-label={restaurant.name}>
      <div className={`story-stage tone-${tone} scene-${scene + 1}`}>
        <svg className="story-wave" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 110 C240 20 470 190 760 110 C1040 30 1230 40 1440 120 L1440 900 L0 900 Z" />
        </svg>
        <div className="story-char" />

        {STORY.scenes.map((s, i) => {
          const Heading = i === 0 ? 'h1' : 'h2';
          return (
            <div key={s.title} className={`story-copy copy-${i + 1}${i === scene ? ' on' : ''}`} inert={i !== scene}>
              <Heading>{s.title}</Heading>
              {s.text && <p>{s.text}</p>}
              {i === 0 && (
                <div className="story-actions">
                  <Link className="c-btn" to="/menu">Explore menu</Link>
                  <Link className="c-btn ghost" to="/reserve">Book a table</Link>
                </div>
              )}
              {i === 3 && <Link className="c-btn ghost" to="/menu">Order now</Link>}
              {i === 4 && <OrderCard dish={dish} />}
            </div>
          );
        })}

        <div className="story-dish">
          <div className="story-board" aria-hidden="true"><i /></div>
          <div className="story-float">
            <DishArt />
          </div>
          <div className="story-steam" aria-hidden="true"><i /><i /><i /></div>
          <ul className="story-labels">
            {STORY.layers.map((label, i) => <li key={label} className={`at-${i + 1}`}>{label}</li>)}
          </ul>
        </div>

        {restaurant.openingHours && <p className="story-hours">Open {restaurant.openingHours}</p>}
        <span className="story-scroll" aria-hidden="true">Scroll</span>
        <div className="story-count" aria-hidden="true">
          <i><b /></i>
          <span><strong>0{scene + 1}</strong>/0{COUNT}</span>
        </div>
      </div>
    </section>
  );
}
