'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Mascot from '@/components/Mascot';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import {
    FIRST_LINE_KEY, OPEN_EVENT, autoOpenKey, clearAfterSignup, dayOneKey, isOnboardingLang, onAfterSignup,
    readAfterSignup, setOnboardingBusy,
} from '@/lib/onboarding';
import { addWord } from '@/api/words';
import { getAnalysisWords } from '@/hooks/useSavedWords';
import OnboardingFlow from '@/components/onboarding/OnboardingFlow';
import DayOneDone from '@/components/onboarding/DayOneDone';
import styles from '@/styles/components/savenudge.module.scss';

const SAVE_GOAL = 2;
const MAX_CHOICES = 3;
const modalOpen = () => !!document.querySelector('[aria-modal="true"]');
// Signed up from a breakdown: time to see the result before the plan opens,
// and how long to wait for a breakdown that never comes (signed up from a
// finished one).
const AFTER_BREAKDOWN_MS = 5000;
const NO_BREAKDOWN_MS = 45000;
const AFTER_SIGNUP_FOR_MS = 30 * 60 * 1000;
const onBreakdownPage = () => /^\/(analyze|sentence)/.test(window.location.pathname);

// Up to three words from the breakdown to keep with one tap: content words
// first (no particles or punctuation), each with its meaning.
const keepChoices = (detail) => {
    if (!detail?.analysis) return [];
    const words = getAnalysisWords(detail.analysis, detail.originalLanguage, detail.translationLanguage)
        .filter((w) => w.translatedWord && !/particle|punctuation/i.test(w.type || ''));
    return words.slice(0, MAX_CHOICES).map((w) => ({ ...w, sentenceId: detail.sentenceId }));
};

// Everything the first-run plan shows outside Home:
// - the questions, opened by WelcomeFirstBreakdown right after sign-up, by the
//   Home card, once on its own on Home for accounts that signed up mid-task,
//   and for those who signed up from a breakdown, once that breakdown is done
// - after the plan's first breakdown, a small "keep the words you want" card
// - after the first saved words, the "First day done" sheet (once per account)
export default function OnboardingHost() {
    const { user, loading } = useAuth();
    const { language } = useLanguage();
    const pathname = usePathname() || '';
    const [flow, setFlow] = useState(null); // source of the open flow
    const [nudge, setNudge] = useState(false);
    const [choices, setChoices] = useState([]);
    const [keeping, setKeeping] = useState(null);
    const [saved, setSaved] = useState([]);
    const [hiddenByModal, setHiddenByModal] = useState(false);
    const [dayOne, setDayOne] = useState(null);
    const [afterSignupAt, setAfterSignupAt] = useState(0);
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

    // Signed up from a breakdown (WelcomeFirstBreakdown calls markAfterSignup):
    // open the plan a few seconds after their breakdown finishes, or after
    // NO_BREAKDOWN_MS if none is running. Never over another popup (trial
    // sheet, weekly limit) and only on the analyzer or a breakdown page.
    useEffect(() => {
        setAfterSignupAt(readAfterSignup());
        return onAfterSignup(() => setAfterSignupAt(readAfterSignup()));
    }, []);
    useEffect(() => {
        if (loading || !user?.userId || !user?.onboarding?.ask || !isOnboardingLang(language)) return;
        const at = afterSignupAt;
        if (!at) return;
        if (Date.now() - at > AFTER_SIGNUP_FOR_MS) {
            clearAfterSignup();
            return;
        }
        let readyAt = at + NO_BREAKDOWN_MS;
        let timer = null;
        const check = () => {
            clearTimeout(timer);
            if (Date.now() - at > AFTER_SIGNUP_FOR_MS) return;
            if (Date.now() < readyAt || modalOpen() || !onBreakdownPage()) {
                timer = setTimeout(check, 2000);
                return;
            }
            clearAfterSignup();
            setAfterSignupAt(0);
            try { localStorage.setItem(autoOpenKey(user.userId), String(Date.now())); } catch {}
            setFlow('after_signup');
        };
        const onDone = () => { readyAt = Math.min(readyAt, Date.now() + AFTER_BREAKDOWN_MS); check(); };
        const onSheetClosed = () => check();
        window.addEventListener('hanbok:breakdown-done', onDone);
        window.addEventListener('hanbok:trial-sheet-closed', onSheetClosed);
        timer = setTimeout(check, 2000);
        return () => {
            clearTimeout(timer);
            window.removeEventListener('hanbok:breakdown-done', onDone);
            window.removeEventListener('hanbok:trial-sheet-closed', onSheetClosed);
        };
    }, [loading, user?.userId, user?.onboarding?.ask, language, afterSignupAt]);

    const closeFlow = useCallback(() => {
        setFlow(null);
        let ranLine = false;
        try { ranLine = sessionStorage.getItem(FIRST_LINE_KEY) === '1'; } catch {}
        if (!ranLine) setOnboardingBusy(false);
    }, []);

    useEffect(() => { if (flow) setOnboardingBusy(true); }, [flow]);

    // The plan's first breakdown is done: ask them to keep some words.
    useEffect(() => {
        const onDone = (e) => {
            let armed = false;
            try {
                armed = sessionStorage.getItem(FIRST_LINE_KEY) === '1';
                sessionStorage.removeItem(FIRST_LINE_KEY);
            } catch {}
            if (!armed) return;
            const list = keepChoices(e?.detail);
            setTimeout(() => {
                setSaved([]);
                setChoices(list);
                setNudge(true);
                track('save_nudge_view', { words: list.length });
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

    // One word in the line means one is enough.
    const goal = choices.length > 0 ? Math.min(SAVE_GOAL, choices.length) : SAVE_GOAL;

    useEffect(() => {
        if (!nudge || saved.length < goal) return;
        const t = setTimeout(() => finishNudge('goal'), 900);
        return () => clearTimeout(t);
    }, [nudge, saved.length, goal, finishNudge]);

    const keep = async (w, i) => {
        if (keeping || saved.some((x) => x.word === w.originalWord)) return;
        setKeeping(w.originalWord);
        track('save_nudge_keep', { index: i });
        try {
            const result = await addWord({
                originalWord: w.originalWord,
                translatedWord: w.translatedWord,
                originalLanguage: w.originalLanguage,
                translationLanguage: w.translationLanguage,
                reading: w.reading,
                sentenceId: w.sentenceId,
            });
            if (!result?.reachedLimit) {
                // Counted by the listener above, and marks it saved in the word list
                window.dispatchEvent(new CustomEvent('hanbok:word-saved', {
                    detail: { word: w.originalWord, meaning: w.translatedWord, lang: w.originalLanguage },
                }));
            }
        } catch { /* the word list's + still works */ }
        setKeeping(null);
    };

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
                        <strong>{saved.length === 0 ? 'Keep the words you want' : saved.length < goal ? 'One more' : 'Nice'}</strong>
                        <span>{choices.length > 0 ? "Tap one and I'll bring it back tomorrow." : "Tap + next to a word. I'll bring it back tomorrow."}</span>
                        {choices.length > 0 && (
                            <span className={styles.choices}>
                                {choices.map((w, i) => {
                                    const done = saved.some((x) => x.word === w.originalWord);
                                    return (
                                        <button
                                            key={w.originalWord}
                                            type="button"
                                            className={`${styles.choice} ${done ? styles.kept : ''}`}
                                            onClick={() => keep(w, i)}
                                            disabled={done || keeping === w.originalWord}
                                            aria-pressed={done}
                                        >
                                            <b lang={w.originalLanguage}>{w.originalWord}</b>
                                            <small>{w.translatedWord}</small>
                                            <i aria-hidden="true">{done ? '✓' : '+'}</i>
                                        </button>
                                    );
                                })}
                            </span>
                        )}
                        <span className={styles.meter} aria-label={`${Math.min(saved.length, goal)} of ${goal} words saved`}>
                            {Array.from({ length: goal }, (_, i) => <i key={i} className={i < saved.length ? styles.full : ''} />)}
                            <small>{Math.min(saved.length, goal)} of {goal} saved</small>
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
