'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import Mascot from '@/components/Mascot';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { holdFreeLook } from '@/lib/freeLook';
import { startCheckout, PRICE_IDS } from '@/lib/checkout';
import { isPlayStoreApp } from '@/lib/pwa';
import { track } from '@/lib/analytics';
import styles from '@/styles/components/sentenceanalyzer/layers.module.scss';
import { PLAN_PRICES, formatPrice } from '@/lib/plans';

const PLAN_NAMES = ['free', 'basic', 'plus'];

const chargeDate = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

// The lock at the end of a layer's free preview.
// - Signed out: make an account (the trial offer comes after). With `unlockKey`,
//   this very layer opens in full once they do, and the lock says so.
// - Signed in and can still trial: one tap to Stripe for the card trial.
// - Otherwise: plans.
// `auto` marks a layer that opened by itself under the breakdown, so its
// views and clicks can be told apart from layers someone opened.
const PlusGate = ({ layer, title, children, auto = false, variant: givenVariant = 'lock', unlockKey = null }) => {
    const { user } = useAuth();
    const signedOut = !user;
    const unlocks = signedOut && !!unlockKey;
    const variant = unlocks ? 'unlock' : givenVariant;
    const plan = PLAN_NAMES[user?.tier || 0] || 'free';
    const trialDays = user?.plusCardTrialDays || 0;
    const canTrial = !signedOut && trialDays > 0 && !isPlayStoreApp();
    const action = signedOut ? 'signup' : canTrial ? 'trial' : 'pricing';
    const [busy, setBusy] = useState(false);
    const ref = useRef(null);

    // Count a view once half the lock has been on screen.
    useEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver((entries) => {
            if (entries.some(e => e.isIntersecting)) {
                track('layer_gate_view', { layer, plan, action, auto, variant });
                observer.disconnect();
            }
        }, { threshold: 0.5 });
        observer.observe(el);
        return () => observer.disconnect();
    }, [layer, plan, action, auto, variant]);

    const onClick = () => {
        if (signedOut) rememberNext();
        if (unlocks) holdFreeLook(unlockKey);
        track('layer_upgrade_click', { layer, plan, action, auto, variant });
    };

    const startTrial = async () => {
        onClick();
        setBusy(true);
        const ok = await startCheckout(PRICE_IDS.PLUS_SUBSCRIPTION, { offer: variant === 'freeLook' ? 'freeLook' : 'layerGate', layer, auto });
        if (!ok) window.location.href = '/pricing';
    };

    return (
        <div className={styles.gate} ref={ref}>
            <Mascot pose="teach" size={64} />
            <div className={styles.gateBody}>
                <b>{title}</b>
                <p>{unlocks ? 'Make a free account and this one opens in full.' : children}</p>
                {action === 'signup' && (
                    <>
                        <Link href={loginHref(true)} className={styles.gateButton} onClick={onClick}>
                            {unlocks ? 'Sign up free to see it' : 'Sign up free'}
                        </Link>
                        <small>{unlocks ? 'No card needed. You get one free look like this a day.' : 'Then try Plus free for 7 days.'}</small>
                    </>
                )}
                {action === 'trial' && (
                    <>
                        <button type="button" className={styles.gateButton} onClick={startTrial} disabled={busy}>
                            {busy ? 'Opening checkout…' : `Try Plus free for ${trialDays} days`}
                        </button>
                        <small>$0 today, then {formatPrice(PLAN_PRICES.plus.monthly)} a month from {chargeDate(trialDays)}. Cancel anytime before.</small>
                    </>
                )}
                {action === 'pricing' && (
                    <Link href="/pricing" data-upsell className={styles.gateButton} onClick={onClick}>
                        Get Plus
                    </Link>
                )}
            </div>
        </div>
    );
};

export default PlusGate;
