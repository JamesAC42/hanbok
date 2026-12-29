'use client';
import { useMemo, useState } from 'react';
import { joiner } from '@/lib/tutorParts';
import { useParts } from './PartsContext';
import { Listen, Rich } from './Bits';
import styles from '@/styles/components/tutorParts.module.scss';

// Shuffled the same way every time for the same sentence, and never already
// in the right order.
export function mixTiles(tiles) {
    const order = tiles.map((t, i) => i);
    let seed = [...tiles.join('')].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7);
    for (let i = order.length - 1; i > 0; i--) {
        seed = (seed * 1103515245 + 12345) >>> 0;
        const j = (seed >>> 8) % (i + 1);
        [order[i], order[j]] = [order[j], order[i]];
    }
    return order.every((v, i) => tiles[v] === tiles[i]) ? [...order.slice(1), order[0]] : order;
}

// Put the sentence together from its pieces. Checks itself when the last
// piece goes in; tap a piece to take it back out.
export default function BuildPart({ part }) {
    const { language, onDone } = useParts();
    const mixed = useMemo(() => mixTiles(part.tiles), [part]);
    const [placed, setPlaced] = useState([]);
    const [misses, setMisses] = useState(0);
    const [shown, setShown] = useState(false);
    const full = placed.length === part.tiles.length;
    const said = placed.map((i) => part.tiles[i]);
    const right = full && [part.tiles, ...part.also].some((o) => o.every((t, i) => t === said[i]));
    const punct = /[.。?？!！]$/;

    const place = (i) => {
        const next = [...placed, i];
        setPlaced(next);
        if (next.length < part.tiles.length) return;
        const words = next.map((k) => part.tiles[k]);
        const ok = [part.tiles, ...part.also].some((o) => o.every((t, k) => t === words[k]));
        if (ok) onDone('build', misses === 0 && !shown);
        else setMisses(misses + 1);
    };
    const show = () => { setShown(true); setPlaced(part.tiles.map((_, i) => i)); };

    return (
        <div className={`${styles.part} ${styles.build} ${right ? styles.solved : ''}`}>
            <p className={styles.ask}>Put it together</p>
            <p className={styles.goal}>{part.en}</p>
            <div className={`${styles.slots} ${full && !right ? styles.slotsWrong : ''} ${right ? styles.slotsRight : ''}`} lang={language}>
                {placed.map((i) => (
                    <button key={i} type="button" className={styles.tile} disabled={right} onClick={() => setPlaced(placed.filter((k) => k !== i))}>
                        {part.tiles[i]}
                    </button>
                ))}
                {!placed.length && <span className={styles.slotsHint}>Tap the words in order</span>}
            </div>
            {!right && (
                <div className={styles.bank}>
                    <div className={`${styles.tiles} ${full ? styles.tilesUsed : ''}`} lang={language}>
                        {mixed.map((i) => (
                            <button key={i} type="button" className={styles.tile} disabled={placed.includes(i)} onClick={() => place(i)}>
                                {part.tiles[i].replace(punct, '')}
                            </button>
                        ))}
                    </div>
                    <div aria-live="polite">
                        {full && (
                            <p className={`${styles.verdict} ${styles.verdictWrong}`}>
                                <b>Not yet.</b> Tap a word to take it out.
                                {misses > 1 && <button type="button" className={styles.textButton} onClick={show}>Show me</button>}
                            </p>
                        )}
                    </div>
                </div>
            )}
            <div aria-live="polite">
                {right && (
                    <p className={`${styles.verdict} ${styles.verdictRight}`}>
                        <b>{shown ? 'This is it.' : 'Right.'}</b> <Rich>{part.n}</Rich>
                        <Listen text={said.join(joiner(language))} en={part.en} small />
                    </p>
                )}
            </div>
        </div>
    );
}
