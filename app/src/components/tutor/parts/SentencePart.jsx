'use client';
import { useState } from 'react';
import { joiner } from '@/lib/tutorParts';
import { useParts } from './PartsContext';
import { Listen, Rich } from './Bits';
import styles from '@/styles/components/tutorParts.module.scss';

// A sentence that comes apart: tap a word for what it means and what its form does.
export default function SentencePart({ part }) {
    const { language } = useParts();
    const firstNote = part.words.findIndex((w) => w.n);
    const [open, setOpen] = useState(firstNote < 0 ? 0 : firstNote);
    const word = part.words[open];
    return (
        <div className={`${styles.part} ${styles.sentence}`}>
            <div className={styles.words}>
                {part.words.map((w, i) => (
                    <button key={i} type="button" className={`${styles.word} ${i === open ? styles.wordOn : ''}`} onClick={() => setOpen(i)} aria-pressed={i === open}>
                        {w.r && <small>{w.r}</small>}
                        <span lang={language}>{w.t}</span>
                        <i>{w.m}</i>
                    </button>
                ))}
            </div>
            <p className={styles.wordNote} aria-live="polite">
                {word.n ? <Rich>{word.n}</Rich> : <><b lang={language}>{word.t.replace(/[.,!?。、！？]+$/, '')}</b> means “{word.m}” here.</>}
            </p>
            <div className={styles.foot}>
                {part.en && <span className={styles.en}>{part.en}</span>}
                <Listen text={part.words.map((w) => w.t).join(joiner(language))} en={part.en} />
            </div>
        </div>
    );
}
