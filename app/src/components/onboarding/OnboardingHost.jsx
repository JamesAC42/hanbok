'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Mascot from '@/components/Mascot';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import {
    FIRST_LINE_KEY, OPEN_EVENT, autoOpenKey, dayOneKey, isOnboardingLang, setOnboardingBusy,
} from '@/lib/onboarding';
import OnboardingFlow from '@/components/onboarding/OnboardingFlow';
import DayOneDone from '@/components/onboarding/DayOneDone';
import styles from '@/styles/components/savenudge.module.scss';

const SAVE_GOAL = 2;
const modalOpen = () => !!document.querySelector('[aria-modal="true"]');

// Everything the first-run plan shows outside Home:
// - the questions, opened by WelcomeFirstBreakdown right after sign-up, by the
//   Home card, or once on its own on Home for accounts that signed up mid-task
// - after the plan's first breakdown, a small "keep the words you want" card
// - after the first saved words, the "First day done" sheet (once per account)
export default function OnboardingHost() {
    const { user, loading } = useAuth();
    const { language } = useLanguage();
    const pathname = usePathname() || '';
    const [flow, setFlow] = useState(null); // source of the open flow
    const [nudge, setNudge] = useState(false);
    const [saved, setSaved] = useState([]);
    const [hiddenByModal, setHiddenByModal] = useState(false);
    const [dayOne, setDayOne] = useState(null);
    const savedRef = useRef([]);
    savedRef.current = saved;

    // Open on request
    useEffect(() => {
        const onOpen = (e) => setFlow(e.detail?.source || 'home');
        window.addEventListener(OPEN_EVENT, onOpen);
        return () => window.removeEventListener(OPEN_EVENT, onOpen);
    }, []);

    // Signed up in the middle of something: open once on their next Home visit.
    useEffect(() => {
        if (loading || !user?.onboarding?.ask || !isOnboardingLang(language) || pathname !== '/home') return;
        let tries = 0;
        let timer;
        const attempt = () => {
            try { if (localStorage.getItem(autoOpenKey(user.userId))) return; } catch { return; }
            if (modalOpen()) {
                if (++tries < 15) timer = setTimeout(attempt, 2000);
                return;
            }
            try { localStorage.setItem(autoOpenKey(user.userId), String(Date.now())); } catch {}
            setFlow('home_auto');
        };
        timer = setTimeout(attempt, 1500);
        return () => clearTimeout(timer);
    }, [loading, user?.userId, user?.onboarding?.ask, language, pathname]);

    const closeFlow = useCallback(() => {
        setFlow(null);
        let ranLine = false;
        try { ranLine = sessionStorage.getItem(FIRST_LINE_KEY) === '1'; } catch {}
        if (!ranLine) setOnboardingBusy(false);
    }, []);

    useEffect(() => { if (flow) setOnboardingBusy(true); }, [flow]);

    // The plan's first breakdown is done: ask them to keep some words.
    useEffect(() => {
        const onDone = () => {
            let armed = false;
            try {
                armed = sessionStorage.getItem(FIRST_LINE_KEY) === '1';
                sessionStorage.removeItem(FIRST_LINE_KEY);
            } catch {}
            if (!armed) return;
            setTimeout(() => {
                setSaved([]);
                setNudge(true);
                track('save_nudge_view');
            }, 1500);
        };
        window.addEventListener('hanbok:breakdown-done', onDone);
        return () => window.removeEventListener('hanbok:breakdown-done', onDone);
    }, []);

    const finishNudge = useCallback((how) => {
        setNudge(false);
        const words = savedRef.current;
        track('save_nudge_end', { how, saved: words.length });
        let shown = true;
        try { shown = !!localStorage.getItem(dayOneKey(user?.userId)); } catch {}
        if (words.length > 0 && !shown && user?.userId) {
            try { localStorage.setItem(dayOneKey(user.userId), String(Date.now())); } catch {}
            setDayOne(words);
        } else {
            setOnboardingBusy(false);
        }
    }, [user?.userId]);

    useEffect(() => {
        if (!nudge) return;
        const onSaved = (e) => {
            const w = e.detail;
            if (!w?.word) return;
            setSaved((list) => (list.some((x) => x.word === w.word) ? list : [...list, w]));
        };
        window.addEventListener('hanbok:word-saved', onSaved);
        const tick = () => setHiddenByModal(modalOpen());
        tick();
        const poll = setInterval(tick, 600);
        return () => {
            window.removeEventListener('hanbok:word-saved', onSaved);
            clearInterval(poll);
        };
    }, [nudge]);

    useEffect(() => {
        if (!nudge || saved.length < SAVE_GOAL) return;
        const t = setTimeout(() => finishNudge('goal'), 900);
        return () => clearTimeout(t);
    }, [nudge, saved.length, finishNudge]);

    // Left the breakdown page
    useEffect(() => {
        if (nudge && !/^\/(analyze|sentence)/.test(pathname)) finishNudge('left');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pathname]);

    if (!user) return null;

    return (
        <>
            {flow && <OnboardingFlow source={flow} onClose={closeFlow} />}
            {nudge && !hiddenByModal && (
                <aside className={styles.nudge} role="status" aria-live="polite" data-corner-card="">
                    <Mascot pose={saved.length > 0 ? 'celebrate' : 'teach'} size={56} />
                    <div className={styles.text}>
                        <strong>{saved.length === 0 ? 'Keep the words you want' : saved.length < SAVE_GOAL ? 'One more' : 'Nice'}</strong>
                        <span>Tap + next to a word. I&apos;ll bring it back tomorrow.</span>
                        <span className={styles.meter} aria-label={`${Math.min(saved.length, SAVE_GOAL)} of ${SAVE_GOAL} words saved`}>
                            {Array.from({ length: SAVE_GOAL }, (_, i) => <i key={i} className={i < saved.length ? styles.full : ''} />)}
                            <small>{Math.min(saved.length, SAVE_GOAL)} of {SAVE_GOAL} saved</small>
                        </span>
                    </div>
                    <button type="button" className={styles.close} onClick={() => finishNudge('close')} aria-label="Close">×</button>
                </aside>
            )}
            {dayOne && (
                <DayOneDone
                    words={dayOne}
                    onClose={() => { setDayOne(null); setOnboardingBusy(false); }}
                />
            )}
        </>
    );
}
