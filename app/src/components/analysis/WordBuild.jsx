'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import kpop from 'kpop';
import Mascot from '@/components/Mascot';
import { MaterialSymbolsPlayArrowRounded } from '@/components/icons/Play';
import { MaterialSymbolsPause } from '@/components/icons/Pause';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import { drawBuild, sceneWidth, HEIGHT, TILE } from '@/lib/wordBuildDraw';
import styles from '@/styles/components/sentenceanalyzer/wordbuild.module.scss';

const STEP_MS = 1250;  // one step, when it plays by itself
const HOLD_MS = 700;   // the pause on each finished step
const SNAP_MS = 260;   // settling on the nearest step after a drag

const toneVar = (tone) => `var(--tone-${tone ?? 0})`;
const blend = (l) => (l.toneTo === undefined || l.toneTo === l.tone
    ? toneVar(l.tone)
    : `color-mix(in srgb, ${toneVar(l.toneTo)} ${Math.round((l.toneBy || 0) * 100)}%, ${toneVar(l.tone)})`);

const Scene = ({ build, t, done, label }) => {
    const { tiles, letters } = drawBuild(build, t, done);
    const w = sceneWidth(build);
    return (
        <svg className={styles.scene} viewBox={`${-w / 2} 0 ${w} ${HEIGHT}`} role="img" aria-label={label}>
            {tiles.map((tile) => {
                const by = Math.round(Math.max(tile.tintBy, tile.glow) * 100);
                const color = toneVar(tile.tint ?? 1);
                return (
                    <g key={tile.key} opacity={tile.opacity} transform={`translate(${tile.x + TILE / 2} ${tile.y + TILE / 2}) rotate(${tile.rotate}) scale(${tile.scale})`}>
                        <rect x="-50" y="-43" width="100" height="100" rx="24" style={{ fill: `color-mix(in srgb, ${color} ${by * 0.75}%, var(--bp-line))` }} />
                        <rect x="-50" y="-50" width="100" height="100" rx="24" strokeWidth="3" style={{ fill: `color-mix(in srgb, ${color} ${by * 0.16}%, var(--tile))`, stroke: `color-mix(in srgb, ${color} ${by * 0.75}%, var(--bp-line))` }} />
                    </g>
                );
            })}
            {letters.map((l) => {
                const turn = l.rotate ? `rotate(${l.rotate} ${l.about[0]} ${l.about[1]})` : undefined;
                if (l.text) {
                    const size = (l.scale ?? 1);
                    return (
                        <text
                            key={l.key} x="0" y="0" opacity={l.opacity} style={{ fill: blend(l) }}
                            transform={`${turn || ''} translate(${l.x} ${l.y}) scale(${size} ${size * (l.squash ?? 1)})`}
                        >{l.text}</text>
                    );
                }
                return (
                    <g key={l.key} opacity={l.opacity} transform={turn} strokeWidth={l.weight * 1.12} style={{ stroke: blend(l) }} fill="none" strokeLinecap="round" strokeLinejoin="round">
                        {l.d.map((d, i) => <path key={i} d={d} />)}
                    </g>
                );
            })}
        </svg>
    );
};

// Words of the language being learned stand out inside an explanation.
const SCRIPTS = { ko: /([가-힣ㄱ-ㅎㅏ-ㅣ]+(?:[\s-]?[가-힣ㄱ-ㅎㅏ-ㅣ]+)*)/, ja: /([\u4e00-\u9fff々\u3040-\u30ffー]+)/ };
const Marked = ({ text, language }) => {
    const script = SCRIPTS[language];
    if (!script || !text) return text || null;
    return text.split(script).map((piece, i) => (i % 2 ? <b key={i}>{piece}</b> : piece));
};

const romanize = (form, language) => {
    if (language !== 'ko') return '';
    try { return kpop.romanize(form); } catch { return ''; }
};

// How a word is built, as something to play with: drag Kkachi along the path
// (or the word itself) and the letters slide, fuse and drop into place.
const WordBuild = ({ build, language, meaning, showPronunciation }) => {
    const { t: tr } = useLanguage();
    const { frames, steps } = build;
    const last = steps.length;

    const [t, setT] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [held, setHeld] = useState(false);
    const [landed, setLanded] = useState(false);
    const at = useRef(0);
    const raf = useRef(0);
    const root = useRef(null);
    const rail = useRef(null);
    const used = useRef(false);

    const go = useCallback((value) => { at.current = value; setT(value); }, []);
    const stop = useCallback(() => { cancelAnimationFrame(raf.current); setPlaying(false); }, []);
    const calm = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Runs t to a target. pace: ms for a whole step; hold: ms to rest on each one.
    const run = useCallback((target, { pace, hold = 0 }) => {
        cancelAnimationFrame(raf.current);
        if (calm()) { go(target); setPlaying(false); setLanded(target === last); return; }
        setLanded(false);
        const dir = target >= at.current ? 1 : -1;
        let before = null;
        let rest = 0;
        const tick = (now) => {
            const dt = before === null ? 0 : Math.min(64, now - before);
            before = now;
            if (rest > 0) rest -= dt;
            else {
                const was = at.current;
                let next = was + (dir * dt) / pace;
                const mark = dir > 0 ? Math.floor(was + 1e-6) + 1 : Math.ceil(was - 1e-6) - 1;
                if (dir > 0 ? next >= mark : next <= mark) {
                    next = mark;
                    if (hold && mark !== target) rest = hold;
                }
                if (dir > 0 ? next >= target : next <= target) next = target;
                go(next);
                if (next === target) { setPlaying(false); setLanded(target === last); return; }
            }
            raf.current = requestAnimationFrame(tick);
        };
        raf.current = requestAnimationFrame(tick);
    }, [go, last]);

    const play = useCallback(() => {
        if (at.current >= last) go(0);
        setPlaying(true);
        run(last, { pace: STEP_MS, hold: HOLD_MS });
    }, [go, last, run]);

    const noteUse = (how) => {
        if (used.current) return;
        used.current = true;
        track('word_build', { how, language, steps: last });
    };

    // Plays once when it comes into view.
    useEffect(() => {
        const el = root.current;
        if (!el) return undefined;
        if (calm() || typeof IntersectionObserver === 'undefined') { go(last); return undefined; }
        const seen = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            seen.disconnect();
            setPlaying(true);
            raf.current = requestAnimationFrame(() => run(last, { pace: STEP_MS, hold: HOLD_MS }));
        }, { threshold: 0.75 });
        seen.observe(el);
        return () => { seen.disconnect(); cancelAnimationFrame(raf.current); };
    }, [go, last, run]);

    const settle = useCallback((target) => {
        const far = Math.abs(target - at.current);
        run(target, { pace: far > 0.6 ? 700 : SNAP_MS / Math.max(far, 0.2) });
    }, [run]);

    /* Dragging: on the path Kkachi follows the finger; on the word itself the
       drag is relative. Pointer capture keeps it going outside the element. */
    const drag = useRef(null);
    const startDrag = (e, onRail) => {
        if (e.button > 0) return;
        stop();
        const box = rail.current.getBoundingClientRect();
        drag.current = { x: e.clientX, from: at.current, box, onRail, moved: false };
        e.currentTarget.setPointerCapture?.(e.pointerId);
    };
    const moveDrag = (e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        if (!d.moved && Math.abs(dx) < 4) return;
        if (!d.moved) {
            d.moved = true;
            setHeld(true);
            setLanded(false);
            // Grabbed the bare path: Kkachi jumps to the finger, then follows it.
            const under = ((d.x - d.box.left) / d.box.width) * last;
            if (d.onRail && Math.abs(under - d.from) * (d.box.width / last) > 28) d.from = under;
            noteUse('drag');
        }
        go(Math.min(last, Math.max(0, d.from + (dx / d.box.width) * last)));
    };
    const endDrag = (e) => {
        const d = drag.current;
        drag.current = null;
        setHeld(false);
        if (!d) return;
        if (d.moved) settle(Math.round(at.current));
        else if (d.onRail && e.type === 'pointerup') { // a tap goes to the nearest stop
            settle(Math.min(last, Math.max(0, Math.round(((e.clientX - d.box.left) / d.box.width) * last))));
            noteUse('tap');
        } else if (at.current % 1) settle(Math.round(at.current));
    };
    const dragProps = (onRail) => ({
        onPointerDown: (e) => startDrag(e, onRail), onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: endDrag,
    });

    const onKey = (e) => {
        const now = Math.round(at.current);
        const to = { ArrowRight: now + 1, ArrowUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, Home: 0, End: last }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        stop();
        settle(Math.min(last, Math.max(0, to)));
        noteUse('key');
    };

    // The words belong to the step under way, not only the one that's finished.
    const now = Math.min(last, Math.floor(t + 0.7));
    const frame = frames[now];
    const tone = now === 0 ? 0 : steps[now - 1].tone;
    const hasMeanings = frames.some((f, i) => i > 0 && f.meaning);
    const percent = (t / last) * 100;

    const notes = useMemo(() => frames.map((f, i) => {
        if (f.notes.some((n) => n.title || n.text)) return f.notes;
        if (i === 0) return [{ title: tr('analysis.conjugation.dictionaryForm'), text: '' }];
        return [{ title: f.stem ? tr('analysis.conjugation.takeOff', { ending: `-${steps[i - 1].label}` }) : f.form, text: '' }];
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [frames, steps]);

    const sign = { add: '+', drop: '−', change: '' };

    return (
        <div ref={root} className={styles.build} data-language={language} data-held={held || undefined} style={{ '--now': toneVar(tone) }}>
            <div className={styles.stage} data-landed={landed || undefined} {...dragProps(false)}>
                <Scene build={build} t={t} done={landed ? 1 : 0} label={frame.form} />
                <div className={styles.captions}>
                    {showPronunciation && language === 'ko' && <span className={styles.sound}>{romanize(frame.form, language)}</span>}
                    {hasMeanings && (
                        <span key={now} className={styles.meaning} data-stem={now > 0 && !frame.meaning ? '' : undefined}>
                            {now === 0 ? meaning || '\u00a0' : frame.meaning || tr('analysis.conjugation.stem')}
                        </span>
                    )}
                </div>
            </div>

            <div className={styles.controls}>
                <button type="button" className={styles.play} onClick={() => { if (playing) stop(); else { play(); noteUse('play'); } }} aria-label={tr(playing ? 'analysis.conjugation.pause' : 'analysis.conjugation.play')}>
                    {playing ? <MaterialSymbolsPause /> : <MaterialSymbolsPlayArrowRounded />}
                </button>
                <div className={styles.slider} data-no-swipe="" {...dragProps(true)}>
                    <div className={styles.rail} ref={rail}>
                        {steps.map((step, i) => (
                            <span key={i} className={styles.leg} style={{ left: `${(i / last) * 100}%`, width: `${100 / last}%`, '--tone': toneVar(step.tone) }}>
                                <i style={{ width: `${Math.min(1, Math.max(0, t - i)) * 100}%` }} />
                            </span>
                        ))}
                        {frames.map((f, i) => (
                            <span key={i} className={styles.stop} data-reached={t >= i - 0.05 || undefined} data-now={i === now || undefined} data-edge={i === 0 ? 'start' : i === last ? 'end' : undefined} style={{ left: `${(i / last) * 100}%`, '--tone': toneVar(i ? steps[i - 1].tone : 0) }}>
                                <i />
                                <em>{i ? `${sign[steps[i - 1].kind]}${steps[i - 1].label}` : f.form}</em>
                            </span>
                        ))}
                        <span
                            className={styles.knob} role="slider" tabIndex={0} onKeyDown={onKey}
                            aria-label={tr('analysis.conjugation.steps')} aria-valuemin={0} aria-valuemax={last} aria-valuenow={Math.round(t)} aria-valuetext={`${frame.form}${frame.meaning ? `, ${frame.meaning}` : ''}`}
                            style={{ left: `${percent}%` }}
                        >
                            <Mascot pose={landed ? 'happy' : held ? 'curious' : 'head'} size={30} label="" />
                        </span>
                    </div>
                </div>
            </div>

            {/* Every step's text shares one grid cell, so the panel is as tall as the longest and never jumps. */}
            <div className={styles.notes}>
                {notes.map((list, i) => (
                    <div key={i} className={styles.note} data-now={i === now || undefined} aria-hidden={i !== now} style={{ '--tone': toneVar(i ? steps[i - 1].tone : 0) }}>
                        {list.map((n, k) => (
                            <div key={k}>
                                {n.title && <strong>{k === 0 && i > 0 && <span className={styles.count}>{i}</span>}<span><Marked text={n.title} language={language} /></span></strong>}
                                {n.text && <p><Marked text={n.text} language={language} /></p>}
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default WordBuild;
