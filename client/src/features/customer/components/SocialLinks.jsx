import { webLink } from '../utils/format.js';

const NAMES = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['youtube', 'YouTube'], ['x', 'X (Twitter)'], ['whatsapp', 'WhatsApp']];

export default function SocialLinks({ social = {} }) {
  const links = NAMES.filter(([key]) => webLink(social[key]));
  if (!links.length) return null;
  return (
    <div className="c-social" aria-label="Follow us">
      {links.map(([key, text]) => <a key={key} href={social[key]} target="_blank" rel="noreferrer">{text}</a>)}
    </div>
  );
}
