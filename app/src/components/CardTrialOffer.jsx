'use client';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import Mascot from '@/components/Mascot';
import InterstitialFrame from '@/components/interstitials/InterstitialFrame';
import { startCheckout, PRICE_IDS } from '@/lib/checkout';
import { isPlayStoreApp } from '@/lib/pwa';
import { track } from '@/lib/analytics';
import styles from '@/styles/components/interstitials.module.scss';
import { FREE_WEEKLY } from '@/lib/freePlan';
import { PLAN_PRICES, formatPrice } from '@/lib/plans';
import { PAYWALL_REVIEW } from '@/lib/reviews';

// Card-required trial (no-card trial off): a few seconds after a breakdown
// that leaves 1 or 2 free breakdowns this week, or right after sign-up from a
// breakdown, offer free days of Plus through Stripe Checkout. The card is taken
// there and charged when the trial ends. Shown at most 3 times, 3 days apart.
const KEY = 'hanbok_card_trial_offer';
const MAX_SHOWS = 3;
const GAP_MS = 3 * 24 * 60 * 60 * 1000;
const COLD_ASKS = false;
// The ask right after sign-up (and its $1 test) ended Dec 21 by James's call:
// 0 taps in ~30 views since Dec 18 at $0 or $1. Card trials then went from 4
// per 74 sign-ups to 0 per 56, so from Dec 27 it is back as a split: accounts
// the server marks signupSheet 'on' (half of new ones, utils/signupSheet) get
// it right after sign-up, or after the first-run plan's breakdown; 'off' and
// older accounts don't. The first-run plan opens once it closes (OnboardingHost).
// Accounts made through a friend's invite ('invited') get it too, unless they
// were already asked on the invite page, and count in neither half.
const sheetHalf = (user) => (['on', 'invited'].includes(user?.signupSheet) ? user.signupSheet : 'off');
const getsSheet = (user) => sheetHalf(user) !== 'off';
const DELAY_MS = 6000;
export const WELCOME_KEY = 'hanbok_trial_after_welcome';
const RETRY_MS = 3000;
const MAX_WAIT_MS = 120000;

// Two designs of the sheet (Dec 18, ideas from app paywalls that sell trials):
// 'timeline' spells out the trial as three dated steps (today / reminder email /
// first charge), puts one real review above the price and "Due today $0.00"
// above the button. 'list' is the older feature list. After a breakdown
// everyone gets 'timeline' (the list got 0 taps in 21 views, Dec 8-15). Right
// after sign-up the list works (2 checkouts in 3 views, Dec 15-17), so new
// accounts are split 50/50, kept per browser. Events carry v=timeline|list.
const VARIANT_KEY = 'hanbok_trial_sheet_v';
// During the sign-up split (Dec 27) everyone gets 'timeline', so the split
// tests one thing: the sheet or no sheet.
const ONE_DESIGN = true;
const pickVariant = (why) => {
    if (why === 'breakdown' || ONE_DESIGN) return 'timeline';
    try {
        let v = localStorage.getItem(VARIANT_KEY);
        if (v !== 'timeline' && v !== 'list') {
            v = Math.random() < 0.5 ? 'timeline' : 'list';
            localStorage.setItem(VARIANT_KEY, v);
        }
        return v;
    } catch {
        return 'timeline';
    }
};

// Price test (Dec 20): right after sign-up, half see "$1 today" instead of
// "$0 today" for the same trial (server PAID_TRIAL_CENTS adds the $1 at
// checkout). Kept per browser; events carry price=free|dollar.
const PRICE_KEY = 'hanbok_trial_price_v';
const PAID_TRIAL_LABEL = '$1';
const pickPrice = () => {
    try {
        let p = localStorage.getItem(PRICE_KEY);
        if (p !== 'free' && p !== 'dollar') {
            p = Math.random() < 0.5 ? 'free' : 'dollar';
            localStorage.setItem(PRICE_KEY, p);
        }
        return p;
    } catch {
        return 'free';
    }
};

// Stripe sends trial_will_end (our reminder email) 3 days before the trial ends,
// same as server/services/cardTrialReminder REMINDER_DAYS.
const REMINDER_DAYS = 3;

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

const Icon = ({ name }) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {name === 'unlock' && <><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V7.5a4 4 0 0 1 7.6-1.7" /></>}
        {name === 'bell' && <><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>}
        {name === 'card' && <><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M3 10h18M7 15h4" /></>}
    </svg>
);

export default function CardTrialOffer() {
    const { user } = useAuth();
    const days = user?.plusCardTrialDays || 0;
    // Read inside the listeners, so a session that loads late still counts.
    const userRef = useRef(user);
    userRef.current = user;
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [trigger, setTrigger] = useState('breakdown');
    const [left, setLeft] = useState(null);
    const [variant, setVariant] = useState('timeline');
    const [priceV, setPriceV] = useState('free');
    const dollar = priceV === 'dollar';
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
                const v = pickVariant(why);
                // The $1 test ended Dec 21 (server PAID_TRIAL_CENTS=0): always $0 today.
                const price = 'free';
                track('card_trial_view', { shown: state.count + 1, trigger: why, left: why === 'breakdown' ? lastLeft : undefined, v, price, sheet: sheetHalf(userRef.current) });
                setVariant(v);
                setPriceV(price);
                setTrigger(why);
                setOpen(true);
            };
            timer = setTimeout(tryShow, delay);
        };
        // After a breakdown (1 or 2 free left, or a new account's first one):
        // 0 taps in 17 views, Dec 13-20, so off for now. The ask stays right
        // after sign-up and in the weekly-limit popup. COLD_ASKS = true brings it back.
        const onDone = async () => {
            if (!COLD_ASKS) {
                // A new account's first breakdown from the first-run plan: the
                // sign-up ask, for the 'on' half and invited accounts only.
                let welcome = false;
                try { welcome = sessionStorage.getItem(WELCOME_KEY) === '1'; sessionStorage.removeItem(WELCOME_KEY); } catch {}
                if (welcome && getsSheet(userRef.current)) show('welcome', DELAY_MS);
                return;
            }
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
        const onAsk = (e) => {
            if (!getsSheet(userRef.current)) return;
            show(e?.detail?.trigger || 'signup', 0);
        };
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
        track('card_trial_click', { days, trigger, v: variant, price: priceV });
        const ok = await startCheckout(PRICE_IDS.PLUS_SUBSCRIPTION, {
            offer: trigger === 'welcome' ? 'welcomeTrial' : signup ? (dollar ? 'signupTrial1' : 'signupTrial') : 'cardTrial',
            where: variant === 'timeline' ? 'sheetTimeline' : 'sheetList',
            ...(dollar && { paidTrial: true }),
        });
        if (!ok) window.location.href = '/pricing';
    };
    const close = () => {
        track('card_trial_dismiss', { days, trigger, v: variant, price: priceV });
        setOpen(false);
        // The first-run plan waits for this after a sign-up (OnboardingHost).
        window.dispatchEvent(new CustomEvent('hanbok:trial-sheet-closed'));
    };

    const price = `${formatPrice(PLAN_PRICES.plus.monthly)} a month`;

    if (variant === 'timeline') {
        const steps = [
            { icon: 'unlock', when: 'Today', what: dollar ? `${PAID_TRIAL_LABEL}, and Plus unlocks: unlimited breakdowns, audio and sentence maps.` : 'Plus unlocks: unlimited breakdowns, audio and sentence maps.' },
            ...(days > REMINDER_DAYS ? [{ icon: 'bell', when: chargeDate(days - REMINDER_DAYS), what: 'We email you a reminder.' }] : []),
            { icon: 'card', when: chargeDate(days), what: dollar ? `Plus becomes ${price}. Cancel before then and you pay nothing more.` : `Plus becomes ${price}. Cancel before then and you pay nothing.` },
        ];
        return (
            <InterstitialFrame labelledBy="card-trial-title" onClose={close}>
                <div className={`${styles.welcome} ${styles.trialSheet}`}>
                    <Mascot pose="point" size={72} className={styles.trialArt} />
                    <span className={styles.pill}>{signup ? "You're in" : `${days} days free`}</span>
                    <h2 id="card-trial-title" className={styles.title}>
                        {!signup && left
                            ? `${left} free breakdown${left === 1 ? '' : 's'} left this week`
                            : dollar ? `Try Plus for ${days} days for ${PAID_TRIAL_LABEL}` : `Try Plus free for ${days} days`}
                    </h2>
                    <p className={styles.subtitle}>
                        {signup
                            ? `Your free account gets ${freeWeek} breakdowns a week. Plus has no limit.`
                            : left ? `Try Plus free for ${days} days and stop counting.` : 'Everything Hanbok can do, on every sentence you read.'}
                    </p>
                    <ol className={styles.trialSteps} aria-label="How your free trial works">
                        {steps.map((step) => (
                            <li key={step.icon}>
                                <span className={`${styles.trialDot} ${styles[`trialDot_${step.icon}`]}`}><Icon name={step.icon} /></span>
                                <b>{step.when}</b>
                                <span>{step.what}</span>
                            </li>
                        ))}
                    </ol>
                    {PAYWALL_REVIEW && (
                        <figure className={styles.trialReview}>
                            <blockquote>&ldquo;{PAYWALL_REVIEW.quote}&rdquo;</blockquote>
                            <figcaption>{PAYWALL_REVIEW.name}{PAYWALL_REVIEW.source === 'reddit' ? ', on Reddit' : ''}</figcaption>
                        </figure>
                    )}
                    {/* Pinned to the bottom on phones while the steps scroll. */}
                    <div className={styles.trialFoot}>
                        <div className={styles.trialDue}>
                            <span>Due today</span>
                            <b>{dollar ? `${PAID_TRIAL_LABEL}.00` : '$0.00'}</b>
                        </div>
                        <div className={styles.actions}>
                            <button type="button" className={styles.primary} onClick={start} disabled={busy}>
                                {busy ? 'Opening checkout…' : dollar ? `Start my ${days} days for ${PAID_TRIAL_LABEL}` : `Start my ${days} free days`}
                            </button>
                            <button type="button" className={styles.secondary} onClick={close}>{signup ? 'Keep the free plan' : 'Not now'}</button>
                        </div>
                        <p className={styles.cardTrialFine}>Cancel anytime from your profile.</p>
                    </div>
                </div>
            </InterstitialFrame>
        );
    }

    return (
        <InterstitialFrame labelledBy="card-trial-title" onClose={close}>
            <div className={styles.welcome}>
                <Mascot pose="point" size={84} />
                <span className={styles.pill}>{signup ? "You're in" : `${days} days free`}</span>
                <h2 id="card-trial-title" className={styles.title}>
                    {signup
                        ? (dollar ? `Want no limit? Try Plus for ${days} days for ${PAID_TRIAL_LABEL}` : `Want no limit? Try Plus free for ${days} days`)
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
                    {dollar ? PAID_TRIAL_LABEL : '$0'} today. Then {price} from {chargeDate(days)}, unless you cancel before then.
                </p>
                <div className={styles.actions}>
                    <button type="button" className={styles.primary} onClick={start} disabled={busy} autoFocus>
                        {busy ? 'Opening checkout…' : dollar ? `Start my ${days} days for ${PAID_TRIAL_LABEL}` : `Start my ${days} free days`}
                    </button>
                    <button type="button" className={styles.secondary} onClick={close}>{signup ? 'Keep the free plan' : 'Not now'}</button>
                </div>
                <p className={styles.cardTrialFine}>{"We'll email you 3 days before your trial ends. Cancel anytime from your profile."}</p>
            </div>
        </InterstitialFrame>
    );
}
