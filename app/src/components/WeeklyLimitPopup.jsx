'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Mascot from '@/components/Mascot';
import { useAuth } from '@/contexts/AuthContext';
import { isPlayStoreApp } from '@/lib/pwa';
import { track } from '@/lib/analytics';
import { PRICE_IDS, startCheckout } from '@/lib/checkout';
import { PLAN_PRICES, BASIC_FOR_SALE, dealYearlyPrice, formatPrice, dealAmountLabel, dealEndsLabel, lifetimeNowPrice } from '@/lib/plans';
import styles from '@/styles/components/limitreachedpopup.module.scss';
import { FREE_WEEKLY } from '@/lib/freePlan';
import { readWaitingSentence } from '@/lib/waitingSentence';
import { LIMIT_REVIEW } from '@/lib/reviews';
import { bonusTomorrow } from '@/lib/dailyBonus';

// The server resets the free week on Sunday at midnight (server time, UTC).
const resetLabel = (now = new Date()) => {
    const days = (7 - now.getUTCDay()) % 7 || 7;
    return days === 1 ? 'tomorrow' : 'on Sunday';
};

// Free accounts that used all their breakdowns this week: the one moment
// someone is already asking for more, and the only ask that has sold (Dec 2026).
// Pick a plan (Basic or Plus) and billing, then one button straight to Stripe
// Checkout. Monthly comes first (Dec 30, 2026): none of the 5 yearly Plus trials
// people opened that month were finished, against 7 of 8 monthly ones. Accounts that can still trial get Plus
// preselected with "$0 today" (the server adds the trial to monthly and yearly
// Plus). Yearly prices follow a running deal from /api/pricing/offer.
const PLANS = {
    basic: {
        name: 'Basic',
        lines: ['Unlimited breakdowns', 'Unlimited saved words', 'Longer texts, up to 5,000 characters'],
        price: { yearly: PRICE_IDS.BASIC_SUBSCRIPTION_YEARLY, monthly: PRICE_IDS.BASIC_SUBSCRIPTION },
    },
    plus: {
        name: 'Plus',
        lines: BASIC_FOR_SALE
            ? ['Everything in Basic', 'Audio, sentence map and other ways to say it', '120 Speak minutes a month']
            : ['Unlimited breakdowns and saved words', 'Audio, sentence map and other ways to say it', '120 Speak minutes a month'],
        price: { yearly: PRICE_IDS.PLUS_SUBSCRIPTION_YEARLY, monthly: PRICE_IDS.PLUS_SUBSCRIPTION },
    },
};
// Lifetime Plus beside Plus, once the server's offer says so
// (LIFETIME_IN_LIMIT_POPUP_FROM). For people who don't want one more
// subscription. Never preselected: Plus stays the first choice.
const LIFETIME_LINES = ['Everything in Plus, for good', 'New features included', 'Nothing to renew or cancel'];
// Plans on offer: Plus only since Basic stopped selling (BASIC_FOR_SALE).
const SHOWN = BASIC_FOR_SALE ? ['basic', 'plus'] : ['plus'];
const firstPlan = (trialDays) => (trialDays || !BASIC_FOR_SALE ? 'plus' : 'basic');

const chargeDate = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

const WeeklyLimitPopup = ({ onClose }) => {
    const { user } = useAuth();
    const trialDays = (typeof window !== 'undefined' && isPlayStoreApp()) ? 0 : (user?.plusCardTrialDays || 0);
    const [deal, setDeal] = useState(null);
    const [lifetime, setLifetime] = useState(null);
    const [busy, setBusy] = useState(false);
    const [plan, setPlan] = useState(firstPlan(trialDays));
    const [billing, setBilling] = useState('monthly');
    const [touched, setTouched] = useState(false);
    const [waiting, setWaiting] = useState(null);
    // Daily extra breakdown half (lib/dailyBonus): say there's one tomorrow,
    // unless the whole week comes back tomorrow anyway
    const bonusLine = bonusTomorrow(user) && resetLabel() !== 'tomorrow';

    // The session can load after the popup opens: preselect Plus once we know
    // they can trial, unless they already picked.
    useEffect(() => {
        if (!touched) setPlan(firstPlan(trialDays));
    }, [trialDays, touched]);

    useEffect(() => {
        const saved = readWaitingSentence(user?.userId);
        setWaiting(saved);
        track('limit_hit', { type: 'sentence-analyses', trialOffered: trialDays ? 1 : 0, waiting: saved ? 1 : 0, bonusLine: bonusLine ? 1 : 0 });
        let cancelled = false;
        fetch('/api/pricing/offer', { credentials: 'include' })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (cancelled) return;
                if (data?.deal?.eligible) setDeal(data.deal);
                const life = data?.lifetime;
                if (life?.inLimitPopup && life.priceId && !life.owned && !isPlayStoreApp()) {
                    setLifetime(life);
                    track('limit_lifetime_view', { price: lifetimeNowPrice(life), trialOffered: trialDays ? 1 : 0 });
                }
            })
            .catch(() => {});
        return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const yearly = (key) => (deal ? dealYearlyPrice(key, deal) : PLAN_PRICES[key].yearly);
    const saving = (key) => Math.round((1 - yearly(key) / (PLAN_PRICES[key].monthly * 12)) * 100);
    const trial = plan === 'plus' && trialDays > 0;

    const pick = (next, nextBilling = billing) => {
        setTouched(true);
        setPlan(next);
        setBilling(nextBilling);
        track('limit_plan_pick', { plan: next, billing: nextBilling });
    };

    const buy = async (option, priceId, extra = {}) => {
        if (busy) return;
        setBusy(option);
        track('limit_upgrade_click', { type: 'sentence-analyses', option, trialOffered: trialDays ? 1 : 0, waiting: waiting ? 1 : 0 });
        const ok = await startCheckout(priceId, { from: 'weekly_limit', ...extra });
        if (!ok) window.location.href = '/pricing';
    };

    const once = plan === 'lifetime';
    const go = () => (once
        ? buy('lifetime', lifetime.priceId, { plan: 'LIFETIME', offer: 'weeklyLimit', where: 'lifetime' })
        : buy(`${plan}_${billing}${trial ? '_trial' : ''}`, PLANS[plan].price[billing], {
            offer: trial ? 'limitTrial' : 'weeklyLimit',
            where: `${plan}_${billing}`,
        }));

    const amount = once ? lifetimeNowPrice(lifetime) : billing === 'yearly' ? yearly(plan) : PLAN_PRICES[plan].monthly;
    const period = billing === 'yearly' ? 'a year' : 'a month';
    const cta = busy && busy !== 'more_sentences'
        ? 'Opening checkout…'
        : once ? `Get Lifetime Plus for ${formatPrice(amount)}`
        : trial ? `Start ${trialDays} days free` : `Get ${PLANS[plan].name} for ${formatPrice(amount)} ${period}`;
    const ctaNote = once
        ? 'One payment, not a subscription. 30-day money-back guarantee.'
        : trial
        ? `$0 today. Then ${formatPrice(amount)} ${period} from ${chargeDate(trialDays)}, unless you cancel. We email you 3 days before.`
        : 'Cancel anytime. 30-day money-back guarantee.';

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div
                className={`${styles.popup} ${styles.wide}`}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="limit-popup-title"
            >
                <button className={styles.closeButton} onClick={onClose} aria-label="Close">×</button>
                <div className={styles.art}>
                    <Mascot pose="think" size={84} />
                </div>
                <h2 id="limit-popup-title">You&apos;ve used this week&apos;s {FREE_WEEKLY} free breakdowns</h2>
                {waiting && (
                    <div className={styles.waiting}>
                        <span className={styles.waitingLabel}>Your sentence is waiting</span>
                        <p className={styles.waitingText} lang={waiting.language || undefined}>{waiting.text}</p>
                        <span className={styles.waitingNote}>Upgrade and it&apos;ll be ready to break down when you&apos;re back.</span>
                    </div>
                )}
                <p className={styles.subText}>
                    They come back {resetLabel()}. Or keep going now, with no limit.
                    {deal && <> <strong className={styles.dealLine}>{dealAmountLabel(deal)} yearly plans{ends(deal)}.</strong></>}
                </p>
                {bonusLine && <p className={styles.bonusLine}>Come back tomorrow for 1 more free breakdown.</p>}

                <div className={styles.billing} role="radiogroup" aria-label="Billing">
                    {['monthly', 'yearly'].map((b) => (
                        <button
                            key={b}
                            type="button"
                            role="radio"
                            aria-checked={!once && billing === b}
                            className={!once && billing === b ? styles.billingOn : undefined}
                            onClick={() => pick(once ? 'plus' : plan, b)}
                        >
                            {b === 'yearly' ? 'Yearly' : 'Monthly'}
                            {b === 'yearly' && <span className={styles.save}>Save {SHOWN.length > 1 ? 'up to ' : ''}{Math.max(...SHOWN.map(saving))}%</span>}
                        </button>
                    ))}
                </div>

                <div className={`${styles.plans} ${SHOWN.length === 1 && !lifetime ? styles.plansOne : ''}`} role="radiogroup" aria-label="Plan">
                    {SHOWN.map((key) => {
                        const p = PLANS[key];
                        const y = yearly(key);
                        const on = plan === key;
                        return (
                            <button
                                key={key}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                className={`${styles.plan} ${on ? styles.planOn : ''}`}
                                onClick={() => pick(key)}
                            >
                                <span className={styles.planTop}>
                                    <b>{p.name}</b>
                                    {key === 'plus' && trialDays > 0 && <span className={styles.planTag}>{trialDays} days free</span>}
                                </span>
                                <span className={styles.planPrice}>
                                    {billing === 'yearly'
                                        ? <>{formatPrice(Math.round(y / 12 * 100) / 100)}<small>/month</small></>
                                        : <>{formatPrice(PLAN_PRICES[key].monthly)}<small>/month</small></>}
                                </span>
                                <span className={styles.planBilled}>
                                    {billing === 'yearly'
                                        ? <>{deal && <s>{formatPrice(PLAN_PRICES[key].yearly)}</s>} {formatPrice(y)} billed yearly</>
                                        : 'billed monthly'}
                                </span>
                                <ul>
                                    {p.lines.map((l) => <li key={l}>{l}</li>)}
                                </ul>
                            </button>
                        );
                    })}
                    {lifetime && (
                        <button
                            type="button"
                            role="radio"
                            aria-checked={once}
                            className={`${styles.plan} ${once ? styles.planOn : ''}`}
                            onClick={() => pick('lifetime')}
                        >
                            <span className={styles.planTop}><b>Lifetime Plus</b></span>
                            <span className={styles.planPrice}>
                                {formatPrice(lifetimeNowPrice(lifetime))}<small>once</small>
                            </span>
                            <span className={styles.planBilled}>
                                {lifetime.sale && <><s>{formatPrice(lifetime.amount)}</s>{' '}</>}not another subscription
                            </span>
                            <ul>
                                {LIFETIME_LINES.map((l) => <li key={l}>{l}</li>)}
                            </ul>
                        </button>
                    )}
                </div>

                <button type="button" data-upsell className={styles.buyButton} onClick={go} disabled={!!busy}>
                    {cta}
                </button>
                <p data-upsell className={`${styles.fine} ${styles.ctaNote}`}>{ctaNote}</p>
                {/* Under the button so it stays on a phone's first screen. */}
                {LIMIT_REVIEW && (
                    <figure className={styles.review}>
                        <blockquote>&ldquo;{LIMIT_REVIEW.quote}&rdquo;</blockquote>
                        <figcaption>{LIMIT_REVIEW.name}</figcaption>
                    </figure>
                )}

                <p data-upsell className={styles.fine}>
                    <button
                        type="button"
                        className={styles.linkButton}
                        onClick={() => buy('more_sentences', PRICE_IDS.MORE_SENTENCES)}
                        disabled={!!busy}
                    >
                        {busy === 'more_sentences' ? 'Opening checkout…' : 'Or 100 extra breakdowns for $1, once'}
                    </button>
                    {' · '}
                    <Link href="/pricing" onClick={() => { track('limit_upgrade_click', { type: 'sentence-analyses', option: 'pricing' }); onClose(); }}>
                        Compare plans
                    </Link>
                </p>
                <button type="button" className={styles.cancelButton} onClick={onClose}>
                    I&apos;ll wait
                </button>
            </div>
        </div>
    );
};

const ends = (deal) => {
    const label = dealEndsLabel(deal);
    return label ? `, ${label.replace(/^Ends/, 'ends')}` : '';
};

export default WeeklyLimitPopup;
