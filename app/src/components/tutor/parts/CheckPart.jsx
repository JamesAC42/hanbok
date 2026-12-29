'use client';
import { useState } from 'react';
import { useParts } from './PartsContext';
import { Listen, Rich } from './Bits';
import styles from '@/styles/components/tutorParts.module.scss';

// One question. A wrong pick says why it doesn't fit and lets them try again.
export default function CheckPart({ part }) {
    const { language, onDone } = useParts();
    const [tried, setTried] = useState([]);
    const pick = tried[tried.length - 1];
    const solved = pick === part.answer;
    const gap = part.q.includes('___');
    const [before, after] = part.q.split('___');

    const choose = (i) => {
        if (solved || tried.includes(i)) return;
        setTried([...tried, i]);
        if (i === part.answer) onDone('check', tried.length === 0);
    };

    return (
        <div className={`${styles.part} ${styles.check} ${solved ? styles.solved : ''}`}>
            <p className={styles.ask}><Rich>{part.ask}</Rich></p>
            <p className={`${styles.question} ${gap ? '' : styles.questionPlain}`} lang={gap ? language : undefined}>
                {gap ? (
                    <>
                        {before}
                        <span className={`${styles.gap} ${pick === undefined ? '' : solved ? styles.gapRight : styles.gapWrong}`} key={tried.length}>
                            {pick === undefined ? '\u00a0' : part.options[pick]}
                        </span>
                        {after}
                    </>
                ) : <Rich>{part.q}</Rich>}
            </p>
            {part.en && <p className={styles.en}>{part.en}</p>}
            <div className={styles.options}>
                {part.options.map((o, i) => (
                    <button
                        key={o}
                        type="button"
                        lang={language}
                        className={`${styles.option} ${solved && i === part.answer ? styles.optionRight : ''} ${tried.includes(i) && i !== part.answer ? styles.optionWrong : ''}`}
                        disabled={solved ? i !== part.answer : tried.includes(i)}
                        onClick={() => choose(i)}
                    >
                        {o}
                    </button>
                ))}
            </div>
            <div aria-live="polite">
                {pick !== undefined && (
                    <p className={`${styles.verdict} ${solved ? styles.verdictRight : styles.verdictWrong}`} key={pick}>
                        <b>{solved ? 'Right.' : 'Not that one.'}</b> <Rich>{part.why[pick]}</Rich>
                        {solved && gap && <Listen text={part.q.replace('___', part.options[part.answer])} en={part.en} small />}
                    </p>
                )}
            </div>
        </div>
    );
}
