'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import { viaSource } from '@/lib/viaSource';
import LiveDemo from '@/components/adlanding/LiveDemo';
import { isPunct } from '@/components/learn/Example';
import styles from '@/styles/pages/adlanding.module.scss';

// The card under the answer on a phrase page. Four designs; paste for everyone
// per visitor (kept in localStorage), or forced with ?v=:
//   scenes:           the page's example lines as tabs, already broken down,
//                     one tap to the full breakdown.
//   check:            one quick question about who you can say it to, then the demo.
//   paste:            an empty box for the line the visitor heard, with real song
//                     lines and examples to tap instead.
//   one:              the page's own best sentence, its pieces with the meanings
//                     hidden, and a single "Break this down" button. Nothing to
//                     type or choose; sign-up is asked for under the result.
// Every try is counted as seo_try { source, variant }.
// Dec 13-17 read (try per card view): one 3.3%, paste 3.2%, scenes 2.4%,
// check 1.1%. Dec 17-20, one vs paste head to head: paste 29/416 (7.0%),
// one 12/390 (3.1%). Everyone gets paste now; ?v= still forces any design.
const VARIANTS = ['scenes', 'check', 'paste', 'one'];
const SPLIT = ['paste'];
const VARIANT_KEY = 'phraseCardVariant';

const REGISTER_CHOICES = [
    { key: 'casual', label: 'Close friends, or people younger than you' },
    { key: 'polite', label: 'Most people, politely' },
    { key: 'formal', label: 'Strangers, customers, your boss' },
    { key: 'any', label: 'Pretty much anyone' },
];
// Only words that are actually rude get the fifth choice, so it isn't a giveaway elsewhere.
const RUDE_CHOICE = { key: 'rude', label: 'Nobody, really: it can offend' };

const go = (router, setLanguage, lang, text, source, props) => {
    setLanguage(lang);
    try {
        localStorage.setItem('pendingAnalysis', text);
        localStorage.setItem('pendingAnalysisRun', '1');
    } catch { /* private mode: the analyzer opens empty */ }
    track('seo_try', { source, ...props });
    router.push('/analyze');
};

function QuickCheck({ word, register, why, lang, onDone }) {
    const choices = register === 'rude' ? [...REGISTER_CHOICES, RUDE_CHOICE] : REGISTER_CHOICES;
    const [picked, setPicked] = useState(null);
    const right = picked === register;
    return (
        <div className={styles.check}>
            <p className={styles.checkQ}>Quick check: who can you say <b lang={lang}>{word}</b> to?</p>
            <div className={styles.checkOptions}>
                {choices.map((c) => (
                    <button key={c.key} type="button" disabled={picked !== null}
                        className={picked === null ? undefined : c.key === register ? styles.checkRight : c.key === picked ? styles.checkWrong : styles.checkOff}
                        onClick={() => { setPicked(c.key); track('phrase_check_answer', { right: c.key === register ? 1 : 0 }); }}>
                        {c.label}
                    </button>
                ))}
            </div>
            {picked !== null && (
                <div className={styles.checkResult}>
                    <p><b>{right ? 'Right.' : 'Not quite.'}</b> {why}</p>
                    <button type="button" className={styles.checkNext} onClick={onDone}>See it in a sentence</button>
                </div>
            )}
        </div>
    );
}

function PasteFirst({ word, lang, picks, source }) {
    const router = useRouter();
    const { setLanguage } = useLanguage();
    const [text, setText] = useState('');
    const submit = (e) => {
        e.preventDefault();
        if (text.trim()) go(router, setLanguage, lang, text.trim(), source, { own: 1, variant: 'paste' });
    };
    return (
        <div className={styles.pasteFirst}>
            <p className={styles.pasteFirstQ}>Heard <b lang={lang}>{word}</b> in a show or a song? Paste the whole line.</p>
            <form className={styles.demoForm} onSubmit={submit}>
                <label htmlFor="live-demo" className={styles.srOnly}>{{ ja: 'Japanese', zh: 'Chinese' }[lang] || 'Korean'} sentence to break down</label>
                <input id="live-demo" lang={lang} className={styles.demoInput} value={text}
                    onChange={(e) => setText(e.target.value)} placeholder="Paste the line here" autoComplete="off" enterKeyHint="go" />
                <button type="submit" className={styles.demoButton} disabled={!text.trim()}>Break it down</button>
            </form>
            {picks.length > 0 && (
                <>
                    <p className={styles.pastePicksLabel}>Or tap one of these</p>
                    <ul className={styles.pastePicks}>
                        {picks.map((p) => (
                            <li key={p.text}>
                                <button type="button" onClick={() => go(router, setLanguage, lang, p.text, source, { own: 0, variant: 'paste', pick: p.kind })}>
                                    <b lang={lang}>{p.text}</b>
                                    <span>{p.en}</span>
                                    {p.from && <small>{p.from}</small>}
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}

function OneTap({ preset, lang, source }) {
    const router = useRouter();
    const { setLanguage } = useLanguage();
    const pieces = preset.words.map((w) => w.parts.filter((p) => !isPunct(p)).map((p) => p.t).join('')).filter(Boolean);
    return (
        <div className={styles.oneTap}>
            {preset.context && <p className={styles.oneTapContext}>{preset.context}</p>}
            <p className={styles.oneTapKo} lang={lang}>{preset.sentence}</p>
            <p className={styles.oneTapEn}>&ldquo;{preset.en}&rdquo;</p>
            <ul className={styles.oneTapPieces} aria-label={`${pieces.length} pieces in this sentence`}>
                {pieces.map((t, i) => (
                    <li key={i}><b lang={lang}>{t}</b><span aria-hidden="true" /></li>
                ))}
            </ul>
            <button type="button" className={styles.oneTapButton}
                onClick={() => go(router, setLanguage, lang, preset.sentence, source, { own: 0, variant: 'one' })}>
                Break this down
            </button>
            <p className={styles.oneTapNote}>Every word, the grammar and the audio. Free, no sign-up.</p>
        </div>
    );
}

export default function TryCard({ word, register, why, presets, start = 0, lines = [], lang = 'ko', source = 'phrase_page_top' }) {
    // null until the visitor's design is picked, so most visitors don't see the scenes card flash first.
    const [variant, setVariant] = useState(null);
    const [checked, setChecked] = useState(false);
    const seen = useRef(false);

    useEffect(() => {
        let v = 'paste';
        try {
            const want = new URLSearchParams(window.location.search).get('v');
            if (VARIANTS.includes(want)) v = want;
            else {
                // Even split, kept per visitor so every phrase page shows them the same card.
                const kept = localStorage.getItem(VARIANT_KEY);
                v = SPLIT.includes(kept) ? kept : SPLIT[Math.floor(Math.random() * SPLIT.length)];
                localStorage.setItem(VARIANT_KEY, v);
            }
        } catch { /* private mode: keep the default */ }
        setVariant(v);
        if (!seen.current) {
            seen.current = true;
            const { pathname, search, hostname } = window.location;
            track('phrase_card_view', { variant: v, source, page: pathname, via: viaSource(search, document.referrer, hostname) });
        }
    }, [source]);

    if (variant === 'check' && !checked) {
        return <QuickCheck word={word} register={register} why={why} lang={lang} onDone={() => setChecked(true)} />;
    }

    if (variant === 'paste') {
        const picks = [
            ...lines.slice(0, 2).map((l) => ({ kind: 'song', text: l.text, en: l.translation, from: [l.title, l.artist].filter(Boolean).join(' · ') })),
            ...presets.map((p) => ({ kind: 'example', text: p.sentence, en: p.en })),
        ].slice(0, 4);
        return <PasteFirst word={word} lang={lang} picks={picks} source={source} />;
    }

    if (variant === 'one') return <OneTap preset={presets[start] || presets[0]} lang={lang} source={source} />;

    const demo = (
        <LiveDemo presets={presets} start={start} lang={lang} source={source}
            trackProps={{ variant }} tabsLabel={`Example sentences with ${word}`} />
    );
    // Server HTML keeps the example sentences for crawlers; hidden until the pick is made.
    return variant ? demo : <div style={{ visibility: 'hidden' }}>{demo}</div>;
}
