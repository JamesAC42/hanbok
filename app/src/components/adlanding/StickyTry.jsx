'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/adlanding.module.scss';

// Phone-only bar that shows up once the demo box has scrolled away, so the
// next step is always one tap from wherever the reader is.
// With `paste` (a language code) the bar holds its own box, so a reader can
// paste the line they heard without scrolling back up to the try card.
const LANG_NAMES = { ko: 'Korean', ja: 'Japanese', zh: 'Chinese' };

export default function StickyTry({ target = 'live-demo', title = 'Try it on your own sentence', sub = 'Free, no sign-up', label = 'Try it', source, paste }) {
    const { user } = useAuth();
    const router = useRouter();
    const { setLanguage } = useLanguage();
    const [show, setShow] = useState(false);
    const [boxInView, setBoxInView] = useState(false);
    const [focused, setFocused] = useState(false);
    const [text, setText] = useState('');
    const seen = useRef(false);

    useEffect(() => {
        if (!('IntersectionObserver' in window)) return undefined;
        let io = null;
        let watched = null;
        // The target can be swapped after this mounts: the phrase try card
        // renders a hidden placeholder with the same id, then its real design in
        // an effect. Watching only the first element left the bar hidden on
        // every phrase page, so re-check every second and follow the live one.
        const watch = () => {
            const el = document.getElementById(target);
            if (!el || el === watched) return;
            io?.disconnect();
            watched = el;
            io = new IntersectionObserver(([entry]) => {
                // Only after scrolling past it, not before it has come into view.
                setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0);
            });
            io.observe(el);
        };
        watch();
        const timer = setInterval(watch, 1000);
        return () => { clearInterval(timer); io?.disconnect(); };
    }, [target]);

    // With its own box, the bar steps aside while another paste box on the page
    // is on screen, so a reader never sees two of them at once.
    useEffect(() => {
        if (!paste || !('IntersectionObserver' in window)) return undefined;
        const inView = new Set();
        const io = new IntersectionObserver((entries) => {
            entries.forEach((e) => (e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)));
            setBoxInView(inView.size > 0);
        });
        document.querySelectorAll('[data-paste-box]').forEach((el) => io.observe(el));
        return () => io.disconnect();
    }, [paste]);

    const visible = focused || (show && !boxInView);

    useEffect(() => {
        if (!visible || seen.current || user) return;
        seen.current = true;
        track('sticky_try_view', { source, mode: paste ? 'paste' : 'button' });
    }, [visible, user, source, paste]);

    if (user) return null;

    const submit = (e) => {
        e.preventDefault();
        const value = text.trim();
        if (!value) return;
        setLanguage(paste);
        try {
            localStorage.setItem('pendingAnalysis', value);
            localStorage.setItem('pendingAnalysisRun', '1');
        } catch { /* private mode */ }
        track('sticky_try_click', { source, mode: 'paste' });
        track('seo_try', { source: `${source}_sticky`, own: 1 });
        router.push('/analyze');
    };

    if (paste) {
        const name = LANG_NAMES[paste] || 'Korean';
        return (
            <div className={`${styles.sticky} ${styles.stickyPaste} ${visible ? styles.stickyOn : ''}`} aria-hidden={!visible}>
                <b>{title}</b>
                <form onSubmit={submit}>
                    <label htmlFor={`${target}-sticky`} className={styles.srOnly}>{`Paste a ${name} line`}</label>
                    <input id={`${target}-sticky`} lang={paste} value={text} onChange={(e) => setText(e.target.value)}
                        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
                        placeholder="Paste the line" autoComplete="off" enterKeyHint="go" tabIndex={visible ? 0 : -1} />
                    <button type="submit" className={styles.stickyButton} disabled={!text.trim()} tabIndex={visible ? 0 : -1}>Break it down</button>
                </form>
            </div>
        );
    }

    const go = () => {
        track('sticky_try_click', { source, mode: 'button' });
        const el = document.getElementById(target);
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => el.focus({ preventScroll: true }), 450);
    };

    return (
        <div className={`${styles.sticky} ${show ? styles.stickyOn : ''}`} aria-hidden={!show}>
            <div>
                <b>{title}</b>
                <span>{sub}</span>
            </div>
            <button type="button" className={styles.stickyButton} onClick={go} tabIndex={show ? 0 : -1}>{label}</button>
        </div>
    );
}
