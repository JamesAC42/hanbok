'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/adlanding.module.scss';

// Phone-only bar that shows up once the demo box has scrolled away, so the
// next step is always one tap from wherever the reader is.
export default function StickyTry({ target = 'live-demo', title = 'Try it on your own sentence', sub = 'Free, no sign-up', label = 'Try it', source }) {
    const { user } = useAuth();
    const [show, setShow] = useState(false);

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

    if (user) return null;

    const go = () => {
        track('sticky_try_click', { source });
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
