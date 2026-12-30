import { useState } from 'react';

/** Admin's image URL, with the dish's initial if there is none or it fails to load. */
export default function FoodImage({ src, name, className = '' }) {
  const [failed, setFailed] = useState('');
  if (!src || failed === src) return <span className={`c-img c-noimg ${className}`} role="img" aria-label={name}>{name?.[0]}</span>;
  return <img className={`c-img ${className}`} src={src} alt={name} loading="lazy" onError={() => setFailed(src)} />;
}
