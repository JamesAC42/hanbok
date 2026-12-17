'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import Mascot from '@/components/Mascot';
import InterstitialFrame from '@/components/interstitials/InterstitialFrame';
import { startCheckout, PRICE_IDS } from '@/lib/checkout';
import { isPlayStoreApp } from '@/lib/pwa';
import { track } from '@/lib/analytics';
import styles from '@/styles/components/interstitials.module.scss';
import { FREE_WEEKLY } from '@/lib/freePlan';

// Card-required trial (no-card trial off): a few seconds after a breakdown
// that leaves 1 or 2 free breakdowns this week, or right after sign-up from a
// breakdown, offer free days of Plus through Stripe Checkout. The card is taken
// there and charged when the trial ends. Shown at most 3 times, 3 days apart.
const KEY = 'hanbok_card_trial_offer';
const MAX_SHOWS = 3;
const GAP_MS = 3 * 24 * 60 * 60 * 1000;
const DELAY_MS = 6000;
export const WELCOME_KEY = 'hanbok_trial_after_welcome';
const RETRY_MS = 3000;
const MAX_WAIT_MS = 120000;

const PERKS = [
    'Unlimited sentence breakdowns',
    'Audio for every sentence, slow and normal speed',
    'Unlimited flashcards and grammar practice',
    'Read text from photos and screenshots',
];

const readState = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || { count: 0, last: 0 }; } catch { return { count: 0, last: 0 }; }
};

const chargeDate = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

export default function CardTrialOffer() {
    const { user } = useAuth();
    const days = user?.plusCardTrialDays || 0;
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [trigger, setTrigger] = useState('breakdown');
    const [left, setLeft] = useState(null);
    // Same sign-up copy right after sign-up, or after the first breakdown of a
    // new account that signed up anywhere else (trigger 'welcome').
    const signup = trigger === 'signup' || trigger === 'welcome';
    const freeWeek = user?.weekSentencesTotal || FREE_WEEKLY;

    useEffect(() => {
        if (!days || isPlayStoreApp()) return;
        let timer = null;
        let lastLeft = null;
        // Wait for any other popup (welcome sheet, plans, speak) to close,
        // checking every few seconds for up to two minutes.
        const show = (why, delay) => {
            const state = readState();
            if (state.count >= MAX_SHOWS) return;
            if (why === 'breakdown' && Date.now() - state.last < GAP_MS) return;
            clearTimeout(timer);
            let waited = 0;
            const tryShow = () => {
                if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
                    waited += RETRY_MS;
                    if (waited > MAX_WAIT_MS) { track('card_trial_skip', { reason: 'dialog', trigger: why }); return; }
                    timer = setTimeout(tryShow, RETRY_MS);
                    return;
                }
                try { localStorage.setItem(KEY, JSON.stringify({ count: state.count + 1, last: Date.now() })); } catch {}
                track('card_trial_view', { shown: state.count + 1, trigger: why, left: why === 'breakdown' ? lastLeft : undefined });
                setTrigger(why);
                setOpen(true);
            };
            timer = setTimeout(tryShow, delay);
        };
        // After a breakdown, only when the free week is nearly used up
        // (1 or 2 left): shown cold after any breakdown, 18 of 19 closed it.
        const onDone = async () => {
            // A new account's first breakdown, from the welcome sheet: ask now.
            // Sign-ups from a breakdown said yes to this 2 times in 3 (Dec 15-17).
            let welcome = false;
            try { welcome = sessionStorage.getItem(WELCOME_KEY) === '1'; sessionStorage.removeItem(WELCOME_KEY); } catch {}
            if (welcome) { show('welcome', DELAY_MS); return; }
            try {
                const res = await fetch('/api/quota', { credentials: 'include' });
                const q = res.ok ? await res.json() : null;
                const left = Number(q?.remainingWeekly);
                if (left !== 1 && left !== 2) return;
                lastLeft = left;
                setLeft(left);
            } catch { return; }
            show('breakdown', DELAY_MS);
        };
        // Right after sign-up from a breakdown (WelcomeFirstBreakdown).
        const onAsk = (e) => show(e?.detail?.trigger || 'signup', 0);
        window.addEventListener('hanbok:breakdown-done', onDone);
        window.addEventListener('hanbok:offer-trial', onAsk);
        return () => {
            window.removeEventListener('hanbok:breakdown-done', onDone);
            window.removeEventListener('hanbok:offer-trial', onAsk);
            clearTimeout(timer);
        };
    }, [days]);

    if (!open || !days) return null;

    const start = async () => {
        setBusy(true);
        track('card_trial_click', { days, trigger });
        const ok = await startCheckout(PRICE_IDS.PLUS_SUBSCRIPTION, { offer: trigger === 'welcome' ? 'welcomeTrial' : signup ? 'signupTrial' : 'cardTrial' });
        if (!ok) window.location.href = '/pricing';
    };
    const close = () => {
        track('card_trial_dismiss', { days, trigger });
        setOpen(false);
    };

    return (
        <InterstitialFrame labelledBy="card-trial-title" onClose={close}>
            <div className={styles.welcome}>
                <Mascot pose="point" size={84} />
                <span className={styles.pill}>{signup ? "You're in" : `${days} days free`}</span>
                <h2 id="card-trial-title" className={styles.title}>
                    {signup
                        ? `Want no limit? Try Plus free for ${days} days`
                        : left ? `${left} free breakdown${left === 1 ? '' : 's'} left this week` : `Try Plus free for ${days} days`}
                </h2>
                <p className={styles.subtitle}>
                    {signup
                        ? `Your free account gets ${freeWeek} breakdowns a week. Plus has no limit.`
                        : left ? `Try Plus free for ${days} days and stop counting.` : 'Everything Hanbok can do, on every sentence you read.'}
                </p>
                <ul className={styles.cardTrialPerks}>
                    {PERKS.map((perk) => <li key={perk}><span aria-hidden="true">✓</span>{perk}</li>)}
                </ul>
                <p className={styles.welcomeTrial}>
                    $0 today. Then $10 a month from {chargeDate(days)}, unless you cancel before then.
                </p>
                <div className={styles.actions}>
                    <button type="button" className={styles.primary} onClick={start} disabled={busy} autoFocus>
                        {busy ? 'Opening checkout…' : `Start my ${days} free days`}
                    </button>
                    <button type="button" className={styles.secondary} onClick={close}>{signup ? 'Keep the free plan' : 'Not now'}</button>
                </div>
                <p className={styles.cardTrialFine}>{"We'll email you 3 days before your trial ends. Cancel anytime from your profile."}</p>
            </div>
        </InterstitialFrame>
    );
}
