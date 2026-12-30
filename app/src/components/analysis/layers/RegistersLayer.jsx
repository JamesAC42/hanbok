'use client';
import { useEffect, useRef, useState } from 'react';
import getFontClass from '@/lib/fontClass';
import PlusGate from '@/components/analysis/layers/PlusGate';
import { track } from '@/lib/analytics';
import styles from '@/styles/components/sentenceanalyzer/layers.module.scss';

// "Other ways to say it": the sentence at each politeness level (casual,
// polite, formal), with who you'd say each one to. Korean and Japanese.
// Made once per sentence on the server. Free shows the sentence's own level
// and one more; Plus shows all of them.
const cache = new Map();

const loadRegisters = async (key) => {
    if (!cache.has(key)) {
        cache.set(key, fetch(`/api/analysis/registers?sentence=${encodeURIComponent(key)}`, { credentials: 'include' })
            .then(r => (r.ok ? r.json() : null))
            .then(d => d?.registers || null)
            .catch(() => null)
            .then((v) => { if (!v) cache.delete(key); return v; }));
    }
    return cache.get(key);
};

// Free sees the sentence's own level and the next one; the rest is Plus.
const freeLevels = (ways, current) => {
    const own = ways.findIndex(w => w.level === current);
    const first = own >= 0 ? own : 0;
    const second = first + 1 < ways.length ? first + 1 : first - 1;
    return new Set([first, second]);
};

const RegistersLayer = ({ language, sentenceKey, hasPlus, auto = false, unlockKey = null }) => {
    const [data, setData] = useState(undefined); // undefined loading, null failed
    const [playing, setPlaying] = useState(null);
    const audioRef = useRef(null);
    const urls = useRef({});
    const font = getFontClass(language);

    useEffect(() => {
        let gone = false;
        setData(undefined);
        loadRegisters(sentenceKey).then((v) => { if (!gone) setData(v); });
        return () => { gone = true; };
    }, [sentenceKey]);

    const play = async (way) => {
        try {
            setPlaying(way.level);
            if (!urls.current[way.level]) {
                const params = new URLSearchParams({ word: way.text, language });
                const res = await fetch(`/api/word-audio?${params}`);
                const d = await res.json();
                if (!res.ok || !d.audioUrl) throw new Error('no audio');
                urls.current[way.level] = d.audioUrl;
            }
            if (!audioRef.current) audioRef.current = new Audio();
            const audio = audioRef.current;
            audio.src = urls.current[way.level];
            audio.onended = () => setPlaying(null);
            await audio.play();
            track('register_play', { level: way.level, language });
        } catch {
            setPlaying(null);
        }
    };

    if (data === undefined) {
        return (
            <div className={styles.layerBody}>
                <p className={styles.layerLead}>Rewriting it for a friend, a stranger and a boss…</p>
                <div className={styles.regSkeleton} aria-hidden="true"><span /><span /><span /></div>
            </div>
        );
    }
    if (!data?.ways?.length) {
        return (
            <div className={styles.layerBody}>
                <p className={styles.muted}>Couldn&apos;t make the other versions right now. Try again in a minute.</p>
            </div>
        );
    }

    const open = hasPlus ? null : freeLevels(data.ways, data.current);
    const locked = data.ways.filter((_, i) => open && !open.has(i)).length;
    // Their own sentence first, then what they can see, then what's locked.
    const rank = (w, i) => (w.level === data.current ? 0 : open && !open.has(i) ? 2 : 1);
    const rows = data.ways.map((w, i) => ({ w, i })).sort((a, b) => rank(a.w, a.i) - rank(b.w, b.i) || a.i - b.i);

    return (
        <div className={styles.layerBody}>
            <p className={styles.layerLead}>The same sentence for a friend, a stranger and a boss.</p>
            <ol className={styles.regList}>
                {rows.map(({ w, i }) => {
                    const hidden = open && !open.has(i);
                    const own = w.level === data.current;
                    return (
                        <li key={w.level} className={`${styles.regRow} ${own ? styles.regOwn : ''}`}>
                            <div className={styles.regHead}>
                                <span className={styles.regLabel}>{w.label}</span>
                                {own && <span className={styles.regYours}>Your sentence</span>}
                                {hidden && <span className={styles.plusBadge}>Plus</span>}
                            </div>
                            <div className={hidden ? styles.blurred : undefined} aria-hidden={hidden || undefined}>
                                <div className={styles.regLine}>
                                    <span className={`${styles.regText} ${font}`} lang={language}>{w.text}</span>
                                    {!hidden && (
                                        <button
                                            type="button"
                                            className={styles.regPlay}
                                            onClick={() => play(w)}
                                            aria-label={`Play the ${w.level} version`}
                                            disabled={playing === w.level}
                                        >
                                            {playing === w.level ? '…' : '▶'}
                                        </button>
                                    )}
                                </div>
                                {w.reading && <span className={styles.regReading}>{w.reading}</span>}
                                <p className={styles.regWhen}>
                                    {w.when}
                                    {w.change && !own ? <span className={styles.regChange}> {w.change}</span> : null}
                                </p>
                            </div>
                        </li>
                    );
                })}
            </ol>
            {locked > 0 && (
                <PlusGate layer="registers" auto={auto} unlockKey={unlockKey} title={`See all ${data.ways.length} ways to say it`}>
                    Plus rewrites every sentence you analyze for a friend, a stranger and a boss, with audio.
                </PlusGate>
            )}
        </div>
    );
};

export default RegistersLayer;
