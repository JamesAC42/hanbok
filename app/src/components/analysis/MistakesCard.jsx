'use client';
import { useEffect, useMemo } from 'react';
import { usableMistakes, markParts } from '@/lib/mistakeMarks';
import { track } from '@/lib/analytics';
import getFontClass from '@/lib/fontClass';
import styles from '@/styles/components/sentenceanalyzer/mistakes.module.scss';

// When the input is the learner's own writing and has mistakes, show them
// first: the sentence with the wrong parts marked, the fixed sentence, and
// one line on each. Breakdowns made before Dec 2026 have no mistakes list.
const Marked = ({ text, parts, kind, font }) => (
    <span className={font}>
        {markParts(text, parts).map((p, i) => (p.mark
            ? <mark key={i} className={styles[kind]}>{p.text}</mark>
            : <span key={i}>{p.text}</span>))}
    </span>
);

const MistakesCard = ({ sentence, language }) => {
    const mistakes = useMemo(() => usableMistakes(sentence), [sentence]);
    const font = getFontClass(language);
    // Korean breaks at spaces; Japanese has none, so it keeps normal breaking.
    const line = language === 'ko' ? `${styles.line} ${styles.words}` : styles.line;
    const original = sentence?.original || '';
    const corrected = typeof sentence?.corrected === 'string' ? sentence.corrected.trim() : '';

    useEffect(() => {
        if (mistakes.length) track('mistakes_view', { count: mistakes.length, language });
    // One view per sentence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [original, mistakes.length]);

    if (!mistakes.length) return null;
    const n = mistakes.length;

    return (
        <section className={styles.card} aria-label="Mistakes to fix">
            <h3 className={styles.title}>{n === 1 ? 'One thing to fix' : `${n} things to fix`}</h3>
            <div className={styles.compare}>
                <div className={styles.row}>
                    <span className={styles.label}>You wrote</span>
                    <p className={line}>
                        <Marked text={original} parts={mistakes.map(m => m.wrong)} kind="wrong" font={font} />
                    </p>
                </div>
                {corrected && corrected !== original && (
                    <div className={styles.row}>
                        <span className={styles.label}>Better</span>
                        <p className={line}>
                            <Marked text={corrected} parts={mistakes.map(m => m.fix)} kind="fix" font={font} />
                        </p>
                    </div>
                )}
            </div>
            <ul className={styles.list}>
                {mistakes.map((m, i) => (
                    <li key={i}>
                        <span className={`${styles.change} ${font}`}>
                            <s className={styles.wrong}>{m.wrong}</s>
                            <span className={styles.arrow} aria-hidden="true">→</span>
                            <b className={styles.fix}>{m.fix}</b>
                        </span>
                        {m.why && <span className={styles.why}>{m.why}</span>}
                    </li>
                ))}
            </ul>
            <p className={styles.note}>The breakdown below follows what you wrote.</p>
        </section>
    );
};

export default MistakesCard;
