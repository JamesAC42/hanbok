'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import kpop from 'kpop';
import { MaterialSymbolsPlayArrowRounded } from '@/components/icons/Play';
import { MaterialSymbolsPause } from '@/components/icons/Pause';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import { drawBuild, sceneWidth, TILE, VIEW_HEIGHT, VIEW_TOP } from '@/lib/wordBuildDraw';
import styles from '@/styles/components/sentenceanalyzer/wordbuild.module.scss';

const STEP_MS = 1650;  // one step, when it plays by itself
const HOLD_MS = 950;   // the pause on each finished step, to read it
const FINISH_MS = 1100; // the jump at the end
const SNAP_MS = 260;   // settling on the nearest step after a drag

const toneVar = (tone) => `var(--tone-${tone ?? 0})`;
const blend = (l) => (l.toneTo === undefined || l.toneTo === l.tone
    ? toneVar(l.tone)
    : `color-mix(in srgb, ${toneVar(l.toneTo)} ${Math.round((l.toneBy || 0) * 100)}%, ${toneVar(l.tone)})`);

const thrown = ({ pose: p } = {}) => (p ? `translate(${p.cx + p.dx} ${p.cy + p.dy}) scale(${p.sx} ${p.sy}) translate(${-p.cx} ${-p.cy})` : undefined);

const Spark = ({ s }) => {
    const color = toneVar(s.tone);
    if (s.kind === 'line') return <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} strokeWidth={s.width} strokeLinecap="round" opacity={s.opacity} style={{ stroke: color }} />;
    if (s.kind === 'ring') return <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} fill="none" strokeWidth={s.width} opacity={s.opacity} style={{ stroke: color }} />;
    return <rect x={s.x - s.w / 2} y={s.y - s.h / 2} width={s.w} height={s.h} rx={s.r} transform={s.rotate ? `rotate(${s.rotate} ${s.x} ${s.y})` : undefined} opacity={s.opacity} style={{ fill: color }} />;
};

const Scene = ({ build, picture, label }) => {
    const { tiles, letters, sparks } = picture;
    const w = sceneWidth(build);
    return (
        <svg className={styles.scene} viewBox={`${-w / 2} ${VIEW_TOP} ${w} ${VIEW_HEIGHT}`} role="img" aria-label={label}>
            {sparks.map((s) => <Spark key={s.key} s={s} />)}
            {tiles.map((tile) => {
                const by = Math.round(Math.max(tile.tintBy, tile.glow) * 100);
                const color = toneVar(tile.tint ?? 1);
                const edge = `color-mix(in srgb, ${color} ${by * 0.75}%, var(--bp-line))`;
                return (
                    <g key={tile.key} opacity={tile.opacity} transform={`${thrown(tile) || ''} translate(${tile.x + TILE / 2} ${tile.y + TILE / 2}) rotate(${tile.rotate}) scale(${tile.scale})`}>
                        <rect x="-50" y="-43" width="100" height="100" rx="24" strokeWidth="3" style={{ fill: edge, stroke: edge }} />
                        <rect x="-50" y="-50" width="100" height="100" rx="24" strokeWidth="3" style={{ fill: `color-mix(in srgb, ${color} ${by * (tile.glow ? 0.08 : 0.16)}%, var(--tile))`, stroke: edge }} />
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
                            transform={`${thrown(l) || ''} ${turn || ''} translate(${l.x} ${l.y}) scale(${size} ${size * (l.squash ?? 1)})`}
                        >{l.text}</text>
                    );
                }
                return (
                    <g key={l.key} opacity={l.opacity} transform={turn || thrown(l)} strokeWidth={l.weight * 1.12} style={{ stroke: blend(l) }} fill="none" strokeLinecap="round" strokeLinejoin="round">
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
    // A word joiner keeps the hyphen of -어요 on the same line as its ending.
    return text.replace(/-(?=[가-힣ㄱ-ㅣ\u3040-\u30ff])/g, '-\u2060').split(script).map((piece, i) => (i % 2 ? <b key={i}>{piece}</b> : piece));
};

// How many letter widths the path's labels need, so they can shrink to fit
// (掃除する, す→させ, +られる on a phone). The outer two hang inward.
const labelNeed = (labels) => {
    const wide = labels.map((s) => [...s].reduce((n, ch) => n + (ch > '\u1100' ? 1 : 0.64), 0));
    const last = wide.length - 1;
    const reach = (i) => (i === 0 || i === last ? wide[i] - 1.2 : wide[i] / 2);
    return last * Math.max(...wide.slice(1).map((_, i) => reach(i) + reach(i + 1) + 0.8));
};

const dart = (p) => {
    const u = Math.min(1, Math.max(0, (p - 0.08) / 0.55));
    return u < 0.5 ? 8 * u ** 4 : 1 - ((-2 * u + 2) ** 4) / 2;
};

const romanize = (form, language) => {
    if (language !== 'ko') return '';
    try { return kpop.romanize(form); } catch { return ''; }
};

// How a word is built, as something to play with: drag the handle along the path
// (or the word itself) and the letters slide, fuse and drop into place.
const WordBuild = ({ build, language, showPronunciation }) => {
    const { t: tr } = useLanguage();
    const { frames, steps } = build;
    const last = steps.length;

    const [t, setT] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [held, setHeld] = useState(false);
    const [done, setDone] = useState(0); // 0 → 1 through the finish
    const [glide, setGlide] = useState(false); // playing by itself: the handle hops from stop to stop
    const at = useRef(0);
    const raf = useRef(0);
    const root = useRef(null);
    const rail = useRef(null);
    const used = useRef(false);

    const go = useCallback((value) => { at.current = value; setT(value); }, []);
    const stop = useCallback(() => { cancelAnimationFrame(raf.current); setPlaying(false); }, []);
    const calm = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // The word is finished: it jumps, once.
    const finish = useCallback(() => {
        cancelAnimationFrame(raf.current);
        if (calm()) { setDone(1); return; }
        let start = null;
        const tick = (now) => {
            if (start === null) start = now;
            const d = Math.min(1, (now - start) / FINISH_MS);
            setDone(Math.max(0.001, d));
            if (d < 1) raf.current = requestAnimationFrame(tick);
        };
        raf.current = requestAnimationFrame(tick);
    }, []);

    // Runs t to a target. pace: ms for a whole step; hold: ms to rest on each one.
    const run = useCallback((target, { pace, hold = 0 }) => {
        cancelAnimationFrame(raf.current);
        if (calm()) { go(target); setPlaying(false); setDone(target === last ? 1 : 0); return; }
        const already = at.current >= last;
        if (already && target === last) { setPlaying(false); setDone((d) => d || 1); return; }
        setDone(0);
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
                if (next === target) { setPlaying(false); if (target === last) finish(); return; }
            }
            raf.current = requestAnimationFrame(tick);
        };
        raf.current = requestAnimationFrame(tick);
    }, [finish, go, last]);

    const play = useCallback(() => {
        if (at.current >= last) go(0);
        setPlaying(true);
        setGlide(true);
        run(last, { pace: STEP_MS, hold: HOLD_MS });
    }, [go, last, run]);

    const noteUse = (how) => {
        if (used.current) return;
        used.current = true;
        track('word_build', { how, language, steps: last });
    };

    // Plays once when it comes into view, unless someone got there first.
    useEffect(() => {
        const el = root.current;
        if (!el) return undefined;
        if (calm() || typeof IntersectionObserver === 'undefined') { go(last); setDone(1); return undefined; }
        const seen = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            seen.disconnect();
            if (used.current) return; // already being played with: don't take it over
            setPlaying(true);
            setGlide(true);
            raf.current = requestAnimationFrame(() => run(last, { pace: STEP_MS, hold: HOLD_MS }));
        }, { threshold: 0.75 });
        seen.observe(el);
        return () => { seen.disconnect(); cancelAnimationFrame(raf.current); };
    }, [go, last, run]);

    const settle = useCallback((target) => {
        const far = Math.abs(target - at.current);
        setGlide(at.current % 1 === 0);
        run(target, { pace: far > 0.6 ? 1000 / Math.max(1, far * 0.7) : SNAP_MS / Math.max(far, 0.2) });
    }, [run]);

    /* Dragging: on the path the handle follows the finger; on the word itself the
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
            setDone(0);
            setGlide(false);
            // Grabbed the bare path: the handle jumps to the finger, then follows it.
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

    // The note and the colour turn as a step starts, so you read what is about
    // to happen; the word's sound and meaning turn when its letters land.
    const now = Math.min(last, Math.floor(t + 0.92));
    const said = Math.min(last, Math.floor(t + 0.42));
    const frame = frames[said];
    const tone = now === 0 ? 0 : steps[now - 1].tone;
    const hasMeanings = frames.some((f, i) => i > 0 && f.meaning);
    // Under a finger the handle stays exactly there. On its own it waits, then
    // darts to the next stop as the letters land.
    const lag = t % 1;
    const shown = glide ? Math.floor(t) + dart(lag) : t;
    const percent = (shown / last) * 100;
    const picture = drawBuild(build, t, t >= last ? done : 0);
    const labels = useMemo(() => frames.map((f, i) => (i ? steps[i - 1].label : f.form)), [frames, steps]);
    const need = useMemo(() => labelNeed(labels), [labels]);

    const notes = useMemo(() => frames.map((f, i) => {
        if (f.notes.some((n) => n.title || n.text)) return f.notes;
        if (i === 0) return [{ title: tr('analysis.conjugation.dictionaryForm'), text: '' }];
        return [{ title: f.stem ? tr('analysis.conjugation.takeOff', { ending: steps[i - 1].label.replace('−', '-') }) : f.form, text: '' }];
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [frames, steps]);

    return (
        <div ref={root} className={styles.build} data-language={language} data-held={held || undefined} style={{ '--now': toneVar(tone) }}>
            <div className={styles.stage} style={{ '--hit': picture.hit.toFixed(3) }} {...dragProps(false)}>
                <Scene build={build} picture={picture} label={frame.form} />
                <div className={styles.captions}>
                    {showPronunciation && language === 'ko' && <span className={styles.sound}>{romanize(frame.form, language)}</span>}
                    {hasMeanings && (
                        <span key={said} className={styles.meaning} data-stem={said > 0 && !frame.meaning ? '' : undefined}>
                            {frame.meaning || (said === 0 ? '\u00a0' : tr('analysis.conjugation.stem'))}
                        </span>
                    )}
                </div>
            </div>

            <div className={styles.controls}>
                <button type="button" className={styles.play} onClick={() => { if (playing) stop(); else { play(); noteUse('play'); } }} aria-label={tr(playing ? 'analysis.conjugation.pause' : 'analysis.conjugation.play')}>
                    {playing ? <MaterialSymbolsPause /> : <MaterialSymbolsPlayArrowRounded />}
                </button>
                <div className={styles.slider} data-no-swipe="" {...dragProps(true)}>
                    <div className={styles.rail} ref={rail} data-tight={need > 20 || undefined} style={{ '--need': need.toFixed(1) }}>
                        {steps.map((step, i) => (
                            <span key={i} className={styles.leg} style={{ left: `${(i / last) * 100}%`, width: `${100 / last}%`, '--tone': toneVar(step.tone) }}>
                                <i style={{ width: `${Math.min(1, Math.max(0, shown - i)) * 100}%` }} />
                            </span>
                        ))}
                        {frames.map((f, i) => (
                            <span key={i} className={styles.stop} data-reached={shown >= i - 0.05 || undefined} data-now={i === now || undefined} data-edge={i === 0 ? 'start' : i === last ? 'end' : undefined} style={{ left: `${(i / last) * 100}%`, '--tone': toneVar(i ? steps[i - 1].tone : 0) }}>
                                <i />
                                <em>{labels[i]}</em>
                            </span>
                        ))}
                        <span
                            className={styles.knob} role="slider" tabIndex={0} onKeyDown={onKey}
                            aria-label={tr('analysis.conjugation.steps')} aria-valuemin={0} aria-valuemax={last} aria-valuenow={Math.round(t)} aria-valuetext={`${frame.form}${frame.meaning ? `, ${frame.meaning}` : ''}`}
                            style={{ left: `${percent}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* Every step's text shares one grid cell, so the panel is as tall as the longest and never jumps. */}
            <div className={styles.notes} data-flip={now % 2}>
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
