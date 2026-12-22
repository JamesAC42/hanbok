'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { track } from '@/lib/analytics';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { PRICE_IDS, rememberCheckout, startCheckout } from '@/lib/checkout';
import { PLAN_PRICES, BASIC_FOR_SALE, formatPrice } from '@/lib/plans';
import { TUTOR_PLAN_LIMITS } from '@/lib/tutorPlans';
import styles from '@/styles/pages/tutorlanding.module.scss';

const L = TUTOR_PLAN_LIMITS;

// The three plans, told in Tutor terms. A paid button signs the visitor up and
// then goes straight to checkout (components/ResumeCheckout), tagged tutorPage.
// A signed-in free account (`account`) goes to checkout directly.
export default function TutorPlans({ account = null }) {
    const router = useRouter();
    const [trialDays, setTrialDays] = useState(7);

    useEffect(() => {
        let gone = false;
        fetch('/api/pricing/offer', { credentials: 'include' })
            .then((r) => (r.ok ? r.json() : null))
            .then((offer) => {
                if (gone || !offer?.trial) return;
                setTrialDays(offer.trial.eligible && offer.trial.days > 0 ? offer.trial.days : 0);
            })
            .catch(() => {});
        return () => { gone = true; };
    }, []);

    const buy = async (plan, priceId) => {
        track('tutor_plan_click', { plan, trial: plan === 'plus' && trialDays > 0, account: account ? 'free' : 'none' });
        if (account) {
            const ok = await startCheckout(priceId, { where: 'tutorPage', trial: plan === 'plus' && trialDays > 0 });
            if (!ok) router.push('/pricing');
            return;
        }
        track('checkout_start', { plan: plan === 'plus' ? 'PLUS_SUBSCRIPTION' : 'BASIC_SUBSCRIPTION', loggedIn: false, trial: plan === 'plus' && trialDays > 0, where: 'tutorPage' });
        rememberCheckout(priceId, { where: 'tutorPage' });
        rememberNext('/tutor');
        router.push(loginHref(true));
    };

    return (
        <div data-upsell className={`${styles.plans} ${BASIC_FOR_SALE ? '' : styles.plansTwo}`}>
            <div className={styles.plan}>
                {account && <span className={`${styles.planBadge} ${styles.planBadgeMine}`}>Your plan</span>}
                <h3>Free</h3>
                <div className={styles.price}>$0</div>
                <p className={styles.planWho}>Ask about the sentences you break down.</p>
                <ul>
                    <li>Ask Horangi under any breakdown</li>
                    <li>{L.free.monthlyConversations} chats a month</li>
                    <li>{L.free.maxUserMessages} questions in each chat</li>
                    <li className={styles.planNo}>Blank chats about anything</li>
                </ul>
                <Link
                    href="/analyze"
                    className={styles.planGhost}
                    onClick={() => track('tutor_plan_click', { plan: 'free' })}
                >
                    Break down a sentence
                </Link>
            </div>

            <div className={`${styles.plan} ${styles.planHot}`}>
                {trialDays > 0 && <span className={styles.planBadge}>{trialDays} days free</span>}
                <h3>Plus</h3>
                <div className={styles.price}>{formatPrice(PLAN_PRICES.plus.monthly)}<small>/month</small></div>
                <p className={styles.planWho}>For people who ask a lot.</p>
                <ul>
                    <li>Blank chats about anything</li>
                    <li>{L.plus.monthlyConversations} chats a month</li>
                    <li>{L.plus.maxUserMessages} questions in each chat</li>
                    <li>Unlimited breakdowns, audio and text from photos</li>
                </ul>
                <button type="button" className={styles.planHotBtn} onClick={() => buy('plus', PRICE_IDS.PLUS_SUBSCRIPTION)}>
                    {trialDays > 0 ? `Try Plus free for ${trialDays} days` : 'Get Plus'}
                </button>
                {trialDays > 0 && (
                    <p className={styles.planFine}>Free for {trialDays} days, then {formatPrice(PLAN_PRICES.plus.monthly)} a month. Cancel before then and you pay nothing.</p>
                )}
            </div>

            {BASIC_FOR_SALE && (
            <div className={styles.plan}>
                <h3>Basic</h3>
                <div className={styles.price}>${PLAN_PRICES.basic.monthly}<small>/month</small></div>
                <p className={styles.planWho}>Open chat on a small budget.</p>
                <ul>
                    <li>Blank chats about anything</li>
                    <li>{L.basic.monthlyConversations} chats a month</li>
                    <li>{L.basic.maxUserMessages} questions in each chat</li>
                    <li>Unlimited breakdowns</li>
                </ul>
                <button type="button" className={styles.planGhost} onClick={() => buy('basic', PRICE_IDS.BASIC_SUBSCRIPTION)}>
                    Get Basic
                </button>
            </div>
            )}
        </div>
    );
}
