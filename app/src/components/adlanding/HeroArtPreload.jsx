import { preload } from 'react-dom';

// The painted hero scene is a CSS background, so the browser only finds it
// after the stylesheets load and layout runs. It is the largest thing on the
// first screen (Search Console's LCP element on phrase, how-to-say, grammar,
// learn and lyric pages), so ask for it in the page head, at high priority,
// and only the size this screen will use (700px matches adlanding.module.scss).
export default function HeroArtPreload({ scene = 'ko' }) {
    const name = scene === 'ja' ? 'ja' : 'ko';
    preload(`/images/hero/${name}-phone.webp`, { as: 'image', fetchPriority: 'high', media: '(max-width: 699.98px)' });
    preload(`/images/hero/${name}-desk.webp`, { as: 'image', fetchPriority: 'high', media: '(min-width: 700px)' });
    return null;
}
