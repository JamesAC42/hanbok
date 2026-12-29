'use client';
import { useState } from 'react';
import { useParts } from './PartsContext';
import { Listen, Rich } from './Bits';
import styles from '@/styles/components/tutorParts.module.scss';

// The same thing said to different people. Slide from casual to formal and the
// sentence changes; the words that differ from the level before are marked.
export default function TonePart({ part }) {
    const { language } = useParts();
    const last = part.levels.length - 1;
    const [at, setAt] = useState(Math.min(1, last));
    const level = part.levels[at];
    const before = new Set((part.levels[at - 1]?.t || level.t).split(/\s+/));
    return (
        <div className={`${styles.part} ${styles.tone}`} style={{ '--at': last ? at / last : 0 }}>
            <p className={styles.toneWho}>{level.who}</p>
            <p className={styles.toneText} lang={language} key={at}>
                {level.t.split(/(\s+)/).map((w, i) => (/^\s*$/.test(w) || before.has(w) ? w : <mark key={i}>{w}</mark>))}
            </p>
            {level.r && <p className={styles.reading}>{level.r}</p>}
            {level.n && <p className={styles.note}><Rich>{level.n}</Rich></p>}
            <div className={styles.slider}>
                <input
                    type="range"
                    min="0"
                    max={last}
                    step="1"
                    value={at}
                    onChange={(e) => setAt(Number(e.target.value))}
                    aria-label="Who you are talking to, from casual to formal"
                    aria-valuetext={level.who}
                />
                <div className={styles.sliderEnds}><span>Casual</span><span>Formal</span></div>
            </div>
            <div className={styles.foot}>
                {part.en && <span className={styles.en}>{part.en}</span>}
                <Listen text={level.t} en={part.en} />
            </div>
        </div>
    );
}
