'use client';
import { useState } from 'react';
import { useParts } from './PartsContext';
import { Listen, Rich } from './Bits';
import styles from '@/styles/components/tutorParts.module.scss';

// Two or three forms people mix up. Wide chats show them side by side; narrow
// ones show one at a time with a switch, so only the marked form changes.
export default function ComparePart({ part }) {
    const { language } = useParts();
    const [at, setAt] = useState(0);
    return (
        <div className={`${styles.part} ${styles.compare}`} style={{ '--n': part.items.length }}>
            <div className={styles.switch} role="tablist" aria-label="Compare">
                {part.items.map((it, i) => (
                    <button key={i} type="button" role="tab" aria-selected={i === at} className={i === at ? styles.switchOn : ''} data-tone={i} onClick={() => setAt(i)}>
                        <span lang={language}>{it.form}</span>
                    </button>
                ))}
            </div>
            <div className={styles.sides}>
                {part.items.map((it, i) => (
                    <div key={i} className={`${styles.side} ${i === at ? styles.sideOn : ''}`} data-tone={i}>
                        <strong className={styles.sideForm} lang={language}>{it.form}</strong>
                        <p className={styles.sideWhen}><Rich>{it.when}</Rich></p>
                        <p className={styles.sideText} lang={language}><Rich>{it.t}</Rich></p>
                        {it.r && <p className={styles.reading}>{it.r}</p>}
                        <div className={styles.foot}>
                            <span className={styles.en}>{it.en}</span>
                            <Listen text={it.t} en={it.en} small />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
