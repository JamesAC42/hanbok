'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/adlanding.module.scss';

// A compact "paste your own line" box that starts the breakdown on /analyze.
export default function PasteBox({ lang = 'ko', source, id, placeholder = 'Paste a Korean sentence', label = 'Break it down', tone = 'light' }) {
    const router = useRouter();
    const { setLanguage } = useLanguage();
    const [text, setText] = useState('');

    const submit = (e) => {
        e.preventDefault();
        const value = text.trim();
        if (!value) return;
        setLanguage(lang);
        try {
            localStorage.setItem('pendingAnalysis', value);
            localStorage.setItem('pendingAnalysisRun', '1');
        } catch { /* private mode */ }
        track('seo_try', { source, own: 1 });
        router.push('/analyze');
    };

    return (
        <form data-paste-box className={`${styles.paste} ${tone === 'dark' ? styles.pasteDark : ''}`} onSubmit={submit}>
            <label htmlFor={id} className={styles.srOnly}>{placeholder}</label>
            <input id={id} lang={lang} value={text} onChange={(e) => setText(e.target.value)}
                placeholder={placeholder} autoComplete="off" enterKeyHint="go" />
            <button type="submit" disabled={!text.trim()}>{label}</button>
        </form>
    );
}
