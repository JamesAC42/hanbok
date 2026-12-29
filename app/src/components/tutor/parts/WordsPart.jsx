'use client';
import { useParts } from './PartsContext';
import { Listen } from './Bits';
import styles from '@/styles/components/tutorParts.module.scss';

// New words from the reply. Saved ones go to the learner's word list and come
// back in Review.
export default function WordsPart({ part }) {
    const { language, save, saved } = useParts();
    const left = part.items.filter((w) => !saved.has(w.t));
    return (
        <div className={`${styles.part} ${styles.wordList}`}>
            <div className={styles.wordListHead}>
                <p className={styles.ask}>Words to keep</p>
                {save && (left.length > 0
                    ? <button type="button" className={styles.keep} onClick={() => save(left)}>{left.length === part.items.length ? `Save ${left.length === 1 ? 'it' : `all ${left.length}`}` : `Save ${left.length} more`}</button>
                    : <span className={styles.kept}>Saved to Review</span>)}
            </div>
            <ul>
                {part.items.map((w) => (
                    <li key={w.t}>
                        <Listen text={w.t} en={w.m} small />
                        <span className={styles.wordListText}><b lang={language}>{w.t}</b> {w.r && <small>{w.r}</small>}<i>{w.m}</i></span>
                        {save && (
                            <button type="button" className={`${styles.star} ${saved.has(w.t) ? styles.starOn : ''}`} onClick={() => save([w])} disabled={saved.has(w.t)} aria-label={saved.has(w.t) ? `${w.t} is saved` : `Save ${w.t}`}>
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V20l-6-3.8L6 20Z" /></svg>
                            </button>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}
