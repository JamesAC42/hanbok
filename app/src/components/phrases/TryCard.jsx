'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import LiveDemo from '@/components/adlanding/LiveDemo';
import styles from '@/styles/pages/adlanding.module.scss';

// The card under the answer on a phrase page. Three designs, split evenly at random
// per visitor (kept in localStorage), or forced with ?v=:
//   scenes (default): the page's example lines as tabs, already broken down,
//                     one tap to the full breakdown.
//   check:            one quick question about who you can say it to, then the demo.
//   paste:            an empty box for the line the visitor heard, with real song
//                     lines and examples to tap instead.
// Every try is counted as seo_try { source, variant }.
const VARIANTS = ['scenes', 'check', 'paste'];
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
                <label htmlFor="live-demo" className={styles.srOnly}>{lang === 'ja' ? 'Japanese' : 'Korean'} sentence to break down</label>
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

export default function TryCard({ word, register, why, presets, start = 0, lines = [], lang = 'ko', source = 'phrase_page_top' }) {
    // null until the visitor's design is picked, so 2 in 3 visitors don't see the scenes card flash first.
    const [variant, setVariant] = useState(null);
    const [checked, setChecked] = useState(false);
    const seen = useRef(false);

    useEffect(() => {
        let v = 'scenes';
        try {
            const want = new URLSearchParams(window.location.search).get('v');
            if (VARIANTS.includes(want)) v = want;
            else {
                // Even three-way split, kept per visitor so every phrase page shows them the same card.
                const kept = localStorage.getItem(VARIANT_KEY);
                v = VARIANTS.includes(kept) ? kept : VARIANTS[Math.floor(Math.random() * VARIANTS.length)];
                localStorage.setItem(VARIANT_KEY, v);
            }
        } catch { /* private mode: keep the default */ }
        setVariant(v);
        if (!seen.current) { seen.current = true; track('phrase_card_view', { variant: v, source }); }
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

    const demo = (
        <LiveDemo presets={presets} start={start} lang={lang} source={source}
            trackProps={{ variant }} tabsLabel={`Example sentences with ${word}`} />
    );
    // Server HTML keeps the example sentences for crawlers; hidden until the pick is made.
    return variant ? demo : <div style={{ visibility: 'hidden' }}>{demo}</div>;
}
