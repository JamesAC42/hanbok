'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { romanize } from 'es-hangul';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import styles from './Romanizer.module.scss';

// Hangul to English letters as it is pronounced (Revised Romanization with the
// sound-change rules, from es-hangul). Runs in the browser, no limit.
// "What does it mean?" hands the text to the analyzer like PasteBox.
const SAMPLES = ['사랑해요', '안녕하세요', '보고 싶어', '같이 먹자', '감사합니다', '화이팅'];
const HANGUL = /[가-힣]/;

const romanizeText = (text) => text.split('\n').map((line) => {
    if (!HANGUL.test(line)) return line;
    try { return romanize(line); } catch { return line; }
}).join('\n');

export default function Romanizer({ source = 'korean_romanizer' }) {
    const router = useRouter();
    const { setLanguage } = useLanguage();
    const [text, setText] = useState('같이 먹자');
    const [copied, setCopied] = useState(false);
    const [typed, setTyped] = useState(false);
    const out = useMemo(() => romanizeText(text.slice(0, 2000)), [text]);
    const hasKorean = HANGUL.test(text);

    const onType = (value) => {
        setText(value);
        setCopied(false);
        if (!typed) { setTyped(true); track('romanizer_use', { how: 'type' }); }
    };

    const copy = async () => {
        try { await navigator.clipboard.writeText(out); setCopied(true); } catch { /* blocked */ }
        track('romanizer_copy', {});
    };

    const explain = () => {
        const value = text.trim();
        if (!value) return;
        setLanguage('ko');
        try {
            localStorage.setItem('pendingAnalysis', value);
            localStorage.setItem('pendingAnalysisRun', '1');
        } catch { /* private mode */ }
        track('seo_try', { source: `${source}_top`, own: SAMPLES.includes(value) ? 0 : 1 });
        router.push('/analyze');
    };

    return (
        <div className={styles.tool}>
            <label className={styles.label} htmlFor="romanizer-in">Korean (Hangul)</label>
            <textarea
                id="romanizer-in"
                lang="ko"
                className={styles.input}
                value={text}
                onChange={(e) => onType(e.target.value)}
                placeholder="Type or paste Korean"
                spellCheck={false}
            />
            <div className={styles.samples} aria-label="Examples">
                {SAMPLES.map((s) => (
                    <button key={s} type="button" lang="ko" onClick={() => { setText(s); setCopied(false); track('romanizer_use', { how: 'sample' }); }}>{s}</button>
                ))}
            </div>
            <p className={styles.label} id="romanizer-out-label">In English letters</p>
            <div className={styles.out} aria-live="polite" aria-labelledby="romanizer-out-label">
                {hasKorean ? out : <span className={styles.empty}>Type Korean above to see it in English letters.</span>}
            </div>
            <div className={styles.actions}>
                <button type="button" className={styles.copy} onClick={copy} disabled={!hasKorean}>{copied ? 'Copied' : 'Copy'}</button>
                <button type="button" className={styles.mean} onClick={explain} disabled={!hasKorean}>What does it mean? Break it down</button>
            </div>
            <p className={styles.fine}>Revised Romanization, spelled the way it sounds. Free, no sign-up.</p>
        </div>
    );
}
