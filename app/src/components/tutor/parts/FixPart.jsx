'use client';
import { useState } from 'react';
import { useParts } from './PartsContext';
import { Listen, Rich } from './Bits';
import styles from '@/styles/components/tutorParts.module.scss';

// The learner's sentence with the corrections marked in place. Tap one for why.
export default function FixPart({ part }) {
    const { language } = useParts();
    const changes = part.parts.filter((p) => typeof p !== 'string');
    const [open, setOpen] = useState(0);
    const fixed = part.parts.map((p) => (typeof p === 'string' ? p : p.now)).join('');
    let n = -1;
    return (
        <div className={`${styles.part} ${styles.fix} ${changes.length ? '' : styles.solved}`}>
            <p className={styles.ask}>{changes.length ? `${changes.length} ${changes.length === 1 ? 'thing' : 'things'} to fix` : 'Nothing to fix'}</p>
            <p className={styles.fixLine} lang={language}>
                {part.parts.map((p, i) => {
                    if (typeof p === 'string') return <span key={i}>{p}</span>;
                    n += 1;
                    const k = n;
                    return (
                        <button key={i} type="button" className={`${styles.change} ${k === open ? styles.changeOn : ''}`} onClick={() => setOpen(k)} aria-pressed={k === open}>
                            {p.was.trim() && <del>{p.was.trim()}</del>}
                            {p.now.trim() && <ins>{p.now.trim()}</ins>}
                        </button>
                    );
                })}
            </p>
            {changes[open]?.why && <p className={styles.why} key={open}><Rich>{changes[open].why}</Rich></p>}
            <div className={styles.foot}>
                <span className={styles.en}>{part.en}</span>
                <Listen text={fixed} en={part.en} />
            </div>
        </div>
    );
}
