'use client';
import { useParts } from './PartsContext';
import styles from '@/styles/components/tutorParts.module.scss';

// **bold** inside a line of a part. Everything else is plain text.
export function Rich({ children }) {
    return String(children || '').split(/\*\*(.+?)\*\*/g).map((bit, i) => (i % 2 ? <b key={i}>{bit}</b> : bit));
}

const Speaker = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9.5v5a1 1 0 0 0 1 1h3l4.3 3.6a1 1 0 0 0 1.7-.8V5.7a1 1 0 0 0-1.7-.8L7 8.5H4a1 1 0 0 0-1 1Zm13.2-1.7a1 1 0 0 0-1.4 1.4 4 4 0 0 1 0 5.6 1 1 0 0 0 1.4 1.4 6 6 0 0 0 0-8.4Zm2.8-2.8a1 1 0 0 0-1.4 1.4 8 8 0 0 1 0 11.2 1 1 0 0 0 1.4 1.4 10 10 0 0 0 0-14Z" /></svg>
);

// `en` is what it means: Japanese voices need it to pick the right reading.
export function Listen({ text, en, label = 'Listen', small = false }) {
    const { play, playing } = useParts();
    if (!play) return null;
    const plain = text.replace(/\*\*/g, '');
    return (
        <button
            type="button"
            className={`${styles.listen} ${small ? styles.listenSmall : ''} ${playing === plain ? styles.listenOn : ''}`}
            onClick={(e) => { e.stopPropagation(); play(plain, en); }}
            aria-label={small ? `Listen: ${plain}` : undefined}
        >
            <Speaker />{small ? null : label}
        </button>
    );
}
