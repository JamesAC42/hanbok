'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import { track, getAttribution } from '@/lib/analytics';
import { rememberContextSentence } from '@/lib/firstBreakdown';
import { savePendingImage } from '@/lib/wallImage';
import { isPunct } from '@/components/learn/Example';
import styles from '@/styles/pages/adlanding.module.scss';

// The first thing an ad visitor sees: a real sentence already broken down,
// sitting in the same box they will paste their own into. It steps through
// the words by itself until someone touches it.
//
// presets: [{ key, label?, sentence, en, context?, note?: { ko, text },
//   words: [{ r?, gloss?, tag?, parts: [{ t, g, particle?, base? }] }] }]
// The preset shown first is picked from ?ex=<key>, then utm_content, then the first one.
// photoFor: ?ex keys that also get "pick a screenshot" (and every paid-social
// visit), for ads that promise "snap a page". The photo goes to /analyze.
const isPhotoVisit = (photoFor) => {
    if (!photoFor?.length) return false;
    try {
        const ex = (new URLSearchParams(window.location.search).get('ex') || '').toLowerCase();
        if (photoFor.includes(ex)) return true;
        return /^paid_social$/i.test(getAttribution()?.utm_medium || '');
    } catch { return false; }
};
const STEP_MS = 2300;

const glossOf = (word) => word.gloss || (word.parts.find((p) => !p.particle && !isPunct(p)) || word.parts.find((p) => !isPunct(p)))?.g || '';

export default function LiveDemo({ presets, lang = 'ko', source, id = 'live-demo', cta = 'Break it down', start = 0, trackProps, tabsLabel = 'Example sentences', photoFor = null }) {
    const router = useRouter();
    const { setLanguage } = useLanguage();
    const [index, setIndex] = useState(start);
    const [active, setActive] = useState(0);
    const [auto, setAuto] = useState(true);
    const [text, setText] = useState(presets[start].sentence);
    const inputRef = useRef(null);
    const photoRef = useRef(null);
    const [photo, setPhoto] = useState(false);
    const [photoBusy, setPhotoBusy] = useState(false);

    useEffect(() => { setPhoto(isPhotoVisit(photoFor)); }, [photoFor]);

    const pickPhoto = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setPhotoBusy(true);
        setLanguage(lang);
        const kept = await savePendingImage(file);
        track('seo_photo_pick', { source, kept: kept ? 1 : 0 });
        router.push('/analyze');
    };

    const preset = presets[index];
    const own = text.trim() !== preset.sentence;
    const word = preset.words[active];

    // Match the ad that was clicked: ?ex=slang, or utm_content=...slang...
    useEffect(() => {
        let pick = start;
        try {
            const q = new URLSearchParams(window.location.search);
            const want = (q.get('ex') || q.get('utm_content') || '').toLowerCase();
            const found = want && presets.findIndex((p) => want.includes(p.key));
            if (typeof found === 'number' && found >= 0) pick = found;
        } catch { /* no URL: keep the first */ }
        if (pick !== start) { setIndex(pick); setText(presets[pick].sentence); }
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) setAuto(false);
    }, [presets, start]);

    useEffect(() => { rememberContextSentence(preset.sentence, lang, source); }, [preset.sentence, lang, source]);

    useEffect(() => {
        if (!auto) return undefined;
        const last = active === preset.words.length - 1;
        const timer = setTimeout(() => setActive(last ? 0 : active + 1), last ? STEP_MS * 1.5 : STEP_MS);
        return () => clearTimeout(timer);
    }, [auto, active, preset.words.length]);

    const pickPreset = (i) => {
        setAuto(false);
        setIndex(i);
        setActive(0);
        setText(presets[i].sentence);
        track('demo_tab_pick', { source, tab: presets[i].key });
    };

    const submit = (e) => {
        e.preventDefault();
        const value = text.trim();
        if (!value) return;
        setLanguage(lang);
        try {
            localStorage.setItem('pendingAnalysis', value);
            localStorage.setItem('pendingAnalysisRun', '1');
        } catch { /* private mode: the analyzer opens empty */ }
        track('seo_try', { source, own: own ? 1 : 0, ...trackProps });
        router.push('/analyze');
    };

    return (
        <div className={styles.demo}>
            <form className={styles.demoForm} onSubmit={submit}>
                <label htmlFor={id} className={styles.srOnly}>Korean sentence to break down</label>
                <input
                    ref={inputRef}
                    id={id}
                    lang={lang}
                    className={styles.demoInput}
                    value={text}
                    onChange={(e) => { setAuto(false); setText(e.target.value); }}
                    onFocus={(e) => { setAuto(false); e.target.select(); }}
                    placeholder="Paste a Korean sentence"
                    autoComplete="off"
                    enterKeyHint="go"
                />
                <button type="submit" className={styles.demoButton} disabled={!text.trim()}>
                    {own ? 'Break down mine' : cta}
                </button>
            </form>

            {photo && (
                <div className={styles.demoPhoto}>
                    <input ref={photoRef} type="file" accept="image/*" onChange={pickPhoto} hidden />
                    <button type="button" className={styles.demoPhotoButton} onClick={() => photoRef.current?.click()} disabled={photoBusy}>
                        {photoBusy ? 'Opening…' : 'Or pick a screenshot or photo'}
                    </button>
                </div>
            )}

            <div className={`${styles.demoBody} ${own ? styles.demoDim : ''}`} aria-live="polite">
                {presets.length > 1 && (
                    <div className={styles.demoTabs} role="tablist" aria-label={tabsLabel}>
                        {presets.map((p, i) => (
                            <button key={p.key} type="button" role="tab" aria-selected={i === index}
                                className={i === index ? styles.demoTabOn : undefined} onClick={() => pickPreset(i)}>
                                {p.label}
                            </button>
                        ))}
                    </div>
                )}
                {preset.context && <p className={styles.demoContext}>{preset.context}</p>}
                <p className={styles.demoEn}>&ldquo;{preset.en}&rdquo;</p>

                <div className={styles.demoChips} lang={lang}>
                    {preset.words.map((w, i) => (
                        <button key={`${preset.key}-${i}`} type="button" aria-pressed={i === active}
                            className={`${styles.demoChip} ${i === active ? styles.demoChipOn : ''}`}
                            onClick={() => { setAuto(false); setActive(i); }}>
                            {w.r && <small>{w.r}</small>}
                            <b>
                                {w.parts.map((p, j) => (
                                    <span key={j} className={isPunct(p) ? styles.punct : p.particle ? styles.ending : undefined}>{p.t}</span>
                                ))}
                            </b>
                            <i>{glossOf(w)}</i>
                            {w.tag && <em>{w.tag}</em>}
                        </button>
                    ))}
                </div>

                <div key={`${preset.key}-${active}`} className={styles.demoDetail}>
                    {word.parts.filter((p) => !isPunct(p)).map((p, j) => (
                        <div key={j} className={styles.demoRow}>
                            <span className={p.particle ? styles.ending : undefined} lang={lang}>
                                {p.particle && j > 0 ? `-${p.t}` : p.base || p.t}
                            </span>
                            <span>{p.g}</span>
                        </div>
                    ))}
                </div>

                {preset.note && (
                    <p className={styles.demoNote}>
                        <b lang={lang}>{preset.note.ko}</b> {preset.note.text}
                    </p>
                )}
            </div>
        </div>
    );
}
