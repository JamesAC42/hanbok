'use client';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { startCheckout, PRICE_IDS } from '@/lib/checkout';
import { isPlayStoreApp } from '@/lib/pwa';
import { track } from '@/lib/analytics';
import styles from '@/styles/components/sentenceanalyzer/nextsteps.module.scss';
import { PLAN_PRICES, formatPrice } from '@/lib/plans';

// A quiet, always-there trial offer beside the breakdown, for accounts that
// can still start the card trial and have run at least 2 breakdowns this
// week. The popup version (CardTrialOffer) shows 3 times at most; this one
// stays put unless "Not now" hides it for 3 days.
const HIDE_KEY = 'hanbok_trial_card_hidden_at';
const HIDE_MS = 3 * 24 * 60 * 60 * 1000;
const MIN_WEEK_BREAKDOWNS = 2;

const PERKS = [
    'Unlimited breakdowns',
    'Every phrase in the sentence map explained',
    'Every sound change, plus play along',
];

const chargeDate = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

const hiddenRecently = () => {
    try { return Date.now() - Number(localStorage.getItem(HIDE_KEY) || 0) < HIDE_MS; } catch { return false; }
};

// Whether the card is on the page for this account (the invite card stays away then).
export const trialCardShows = (user) => (user?.plusCardTrialDays || 0) > 0
    && (user?.weekSentencesUsed || 0) >= MIN_WEEK_BREAKDOWNS && !isPlayStoreApp() && !hiddenRecently();

export default function TrialCard({ where }) {
    const { user } = useAuth();
    const days = user?.plusCardTrialDays || 0;
    const used = user?.weekSentencesUsed || 0;
    const [hidden, setHidden] = useState(true);
    const [busy, setBusy] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        setHidden(!trialCardShows({ plusCardTrialDays: days, weekSentencesUsed: used }));
    }, [days, used]);

    useEffect(() => {
        const el = ref.current;
        if (hidden || !el || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver((entries) => {
            if (entries.some(e => e.isIntersecting)) {
                track('trial_card_view', { where, used });
                observer.disconnect();
            }
        }, { threshold: 0.5 });
        observer.observe(el);
        return () => observer.disconnect();
    }, [hidden, where, used]);

    if (hidden) return null;

    const start = async () => {
        setBusy(true);
        track('trial_card_click', { where, used });
        const ok = await startCheckout(PRICE_IDS.PLUS_SUBSCRIPTION, { offer: 'trialCard', where });
        if (!ok) window.location.href = '/pricing';
    };
    const hide = () => {
        try { localStorage.setItem(HIDE_KEY, String(Date.now())); } catch {}
        track('trial_card_hide', { where, used });
        setHidden(true);
    };

    const left = Math.max(0, (user?.weekSentencesTotal || 0) - used);

    return (
        <section className={styles.trial} ref={ref} aria-label="Try Plus">
            <span className={styles.trialPill}>{days} days free</span>
            <h3 className={styles.trialTitle}>
                {user?.weekSentencesTotal ? `${left} free ${left === 1 ? 'breakdown' : 'breakdowns'} left this week` : 'Go further with Plus'}
            </h3>
            <ul className={styles.trialPerks}>
                {PERKS.map(p => <li key={p}><span aria-hidden="true">✓</span>{p}</li>)}
            </ul>
            <button type="button" className={styles.trialButton} onClick={start} disabled={busy}>
                {busy ? 'Opening checkout…' : `Try Plus free for ${days} days`}
            </button>
            <p className={styles.trialFine}>$0 today, then {formatPrice(PLAN_PRICES.plus.monthly)} a month from {chargeDate(days)}. Cancel anytime before.</p>
            <button type="button" className={styles.trialHide} onClick={hide}>Not now</button>
        </section>
    );
}
