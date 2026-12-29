'use client';
import Link from 'next/link';
import Tiger from '@/components/Tiger';
import { useParts } from '@/components/tutor/parts/PartsContext';
import styles from '@/styles/pages/tutor.module.scss';

// What this chat has taught so far: words Horang listed, and how the
// exercises went since the page was opened.
export default function Notebook({ words, results }) {
    const { language, play, playing, save, saved } = useParts();
    const kept = words.filter((w) => saved.has(w.t)).length;

    if (!words.length && !results.length) {
        return (
            <div className={styles.noteEmpty}>
                <Tiger pose="study" size={120} label="" />
                <p>Words Horang teaches you and exercises you finish collect here while you chat.</p>
            </div>
        );
    }
    return (
        <>
            {results.length > 0 && (
                <div className={styles.score}>
                    <p>{results.filter(Boolean).length} of {results.length} right first try</p>
                    <div aria-hidden="true">{results.map((r, i) => <i key={i} className={r ? styles.dotOn : ''} />)}</div>
                </div>
            )}
            {words.length > 0 && (
                <ul className={styles.noteWords}>
                    {words.map((w) => (
                        <li key={w.t}>
                            <button type="button" className={`${styles.noteWord} ${playing === w.t ? styles.noteOn : ''}`} onClick={() => play(w.t, w.m)} aria-label={`Listen: ${w.t}`}>
                                <b lang={language}>{w.t}</b><span>{w.m}</span>
                            </button>
                            <button type="button" className={`${styles.noteSave} ${saved.has(w.t) ? styles.noteSaved : ''}`} onClick={() => save([w])} disabled={saved.has(w.t)} aria-label={saved.has(w.t) ? `${w.t} is saved` : `Save ${w.t}`}>
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V20l-6-3.8L6 20Z" /></svg>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {kept > 0
                ? <Link href="/cards" className={styles.review}>Review {kept} saved {kept === 1 ? 'word' : 'words'}</Link>
                : words.length > 0 && <p className={styles.quiet}>Save a word and it comes back in Review.</p>}
        </>
    );
}
