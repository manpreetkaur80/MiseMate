// Original artwork drawn in code: a copper pot of biryani in five layers.
// The layers move apart using the --explode variable set by ScrollStory.

// Repeatable pseudo-random numbers, so the drawing is identical on every visit.
const rand = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function scatter(count, seed, rx, ry, cy) {
  const next = rand(seed);
  return Array.from({ length: count }, () => {
    const a = next() * Math.PI * 2;
    const r = Math.sqrt(next());
    return { x: 300 + Math.cos(a) * r * rx, y: cy + Math.sin(a) * r * ry, turn: next() * 180 - 90, pick: next() };
  }).sort((a, b) => a.y - b.y);
}

const GRAINS = scatter(520, 7, 188, 62, 322);
const SAUCE = scatter(34, 19, 165, 50, 316);
const PANEER = scatter(13, 43, 148, 42, 304);
const ONION = scatter(42, 61, 158, 46, 292);
const MINT = scatter(11, 97, 130, 36, 286);
const RICE = ['#fff4d6', '#f6d27a', '#eeb04a', '#fbe3a4', '#e8962f'];

const Cube = ({ x, y, turn }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn / 9})`}>
    <path d="M-22 -8 L0 -20 L23 -9 L1 4 Z" fill="#fbe7b9" />
    <path d="M-22 -8 L1 4 L1 24 L-22 11 Z" fill="#dfae62" />
    <path d="M1 4 L23 -9 L22 10 L1 24 Z" fill="#c7873d" />
    <path d="M-10 -10 L8 -3 M-2 -14 L13 -7" stroke="#8a4a1f" strokeWidth="3" strokeLinecap="round" opacity=".75" />
  </g>
);

export default function DishArt() {
  return (
    <svg className="dish" viewBox="0 0 600 520" role="img" aria-label="A copper pot of saffron rice with paneer, onion and mint">
      <defs>
        <linearGradient id="copper" x1="0" x2="1">
          <stop offset="0" stopColor="#5b2a16" /><stop offset=".22" stopColor="#c9743f" /><stop offset=".38" stopColor="#f3b27a" />
          <stop offset=".62" stopColor="#a85a2e" /><stop offset="1" stopColor="#4a2112" />
        </linearGradient>
        <radialGradient id="inside"><stop offset=".6" stopColor="#6e3418" /><stop offset="1" stopColor="#2c1208" /></radialGradient>
        <radialGradient id="shade"><stop offset="0" stopColor="#000" stopOpacity=".38" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
      </defs>

      <ellipse className="dish-shadow" cx="300" cy="476" rx="230" ry="28" fill="url(#shade)" />

      <g className="layer l1">
        <path d="M82 322 C40 318 34 362 92 362" fill="none" stroke="url(#copper)" strokeWidth="14" strokeLinecap="round" />
        <path d="M518 322 C560 318 566 362 508 362" fill="none" stroke="url(#copper)" strokeWidth="14" strokeLinecap="round" />
        <path d="M82 320 C90 420 180 456 300 456 C420 456 510 420 518 320 Z" fill="url(#copper)" />
        <ellipse cx="300" cy="320" rx="218" ry="80" fill="url(#copper)" />
        <ellipse cx="300" cy="322" rx="200" ry="70" fill="url(#inside)" />
        <path d="M110 372 Q300 440 490 372" fill="none" stroke="#f8c795" strokeWidth="2" opacity=".5" />
      </g>

      <g className="layer l2">
        <ellipse cx="300" cy="324" rx="192" ry="64" fill="#d99a3c" />
        {GRAINS.map((g, i) => (
          <ellipse key={i} cx={g.x} cy={g.y} rx="8.5" ry="2.6" fill={RICE[Math.floor(g.pick * RICE.length)]} transform={`rotate(${g.turn} ${g.x} ${g.y})`} />
        ))}
      </g>

      <g className="layer l3">
        {SAUCE.map((s, i) => (
          <g key={i}>
            <ellipse cx={s.x} cy={s.y} rx={14 + s.pick * 16} ry={7 + s.pick * 7} fill={s.pick > 0.5 ? '#b23a1f' : '#cf5a24'} />
            <ellipse cx={s.x - 4} cy={s.y - 3} rx="5" ry="2" fill="#f08a4b" opacity=".8" />
          </g>
        ))}
      </g>

      <g className="layer l4">{PANEER.map((p, i) => <Cube key={i} {...p} />)}</g>

      <g className="layer l5">
        {ONION.map((o, i) => (
          <path key={i} d="M-13 2 Q0 -11 13 1" transform={`translate(${o.x} ${o.y}) rotate(${o.turn})`} fill="none"
            stroke={o.pick > 0.5 ? '#8a4417' : '#b96a24'} strokeWidth="4" strokeLinecap="round" />
        ))}
        {MINT.map((m, i) => (
          <g key={i} transform={`translate(${m.x} ${m.y}) rotate(${m.turn})`}>
            <path d="M-20 0 C-9 -15 11 -13 21 0 C11 13 -9 15 -20 0 Z" fill={m.pick > 0.5 ? '#3f7d32' : '#57983c'} />
            <path d="M-17 0 L17 0" stroke="#a8d081" strokeWidth="1.3" />
          </g>
        ))}
      </g>

      <g className="spoon">
        <path d="M352 258 L540 96" stroke="#b9bdc0" strokeWidth="17" strokeLinecap="round" />
        <path d="M356 252 L536 97" stroke="#eef1f2" strokeWidth="5" strokeLinecap="round" />
        <ellipse cx="322" cy="284" rx="66" ry="28" transform="rotate(-30 322 284)" fill="#9ea3a7" />
        {GRAINS.slice(0, 90).map((g, i) => (
          <ellipse key={i} cx={322 + (g.x - 300) * 0.27} cy={268 + (g.y - 322) * 0.45} rx="8" ry="2.5" fill={RICE[i % RICE.length]}
            transform={`rotate(${g.turn} ${322 + (g.x - 300) * 0.27} ${268 + (g.y - 322) * 0.45})`} />
        ))}
        <Cube x={322} y={248} turn={20} />
      </g>
    </svg>
  );
}
