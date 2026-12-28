'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import profileStyles from '@/styles/components/profile.module.scss';
import Link from 'next/link';
import Dashboard from '@/components/Dashboard';
import SwitchPlanSheet from '@/components/SwitchPlanSheet';
import InviteSection from '@/components/invite/InviteSection';
import { PRICE_IDS } from '@/lib/checkout';
import { formatPrice } from '@/lib/plans';
import { openFixCard, retryFailedPayment } from '@/lib/fixCard';
import { usePlayStoreApp } from '@/lib/pwa';
import { track } from '@/lib/analytics';

const Profile = () => {

    const router = useRouter();
    const { user, isAuthenticated, loading, logout, fetchSession } = useAuth();
    const { t } = useLanguage();
    // Monthly payers can move to yearly on the same subscription.
    const [yearly, setYearly] = useState(null);
    const [switchOpen, setSwitchOpen] = useState(false);
    // Inside the Google Play app nothing is bought or changed: no yearly switch,
    // no Stripe billing link (Play billing rules). The website has both.
    const playApp = usePlayStoreApp();
    const yearlyPrice = user?.tier === 1 ? PRICE_IDS.BASIC_SUBSCRIPTION_YEARLY : user?.tier === 2 ? PRICE_IDS.PLUS_SUBSCRIPTION_YEARLY : null;
    useEffect(() => {
        if (loading || !yearlyPrice || user?.lifetime) return;
        fetch('/api/subscription/switch-preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ priceId: yearlyPrice }),
        }).then((res) => res.json()).then((data) => setYearly(data?.success ? data : null)).catch(() => setYearly(null));
    }, [loading, yearlyPrice, user?.lifetime]);

    // Back from Stripe's card page (?card=updated): charge the new card now.
    const [cardNote, setCardNote] = useState(null);
    useEffect(() => {
        if (loading || !user) return;
        const params = new URLSearchParams(window.location.search);
        if (params.get('card') !== 'updated') return;
        window.history.replaceState(null, '', '/profile');
        if (!user.paymentFailed) return;
        setCardNote({ busy: true, text: 'Trying your new card…' });
        retryFailedPayment().then(async (status) => {
            track('payment_fix_retry', { status });
            if (status === 'paid' || status === 'not_failing') {
                // The webhook turns Plus back on within a few seconds.
                await new Promise((r) => setTimeout(r, 4000));
                await fetchSession();
                setCardNote({ text: 'Payment went through. Plus is back on. Thank you!' });
            } else if (status === 'declined') {
                setCardNote({ text: 'That card was declined too. Try another card.', retry: true });
            } else if (status === 'no_card') {
                setCardNote({ text: 'We could not find a new card. Try updating it again.', retry: true });
            } else {
                setCardNote({ text: 'Something went wrong while charging the card. Stripe will try again soon, or update it again.', retry: true });
            }
        });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading, user?.userId]);
    useEffect(() => {
        if (user?.paymentFailed) track('payment_fix_view', { where: 'profile' });
    }, [user?.paymentFailed]);

    const handleLogout = () => {
        logout();
        router.push('/');
    }

    useEffect(() => {
        if (!loading && !isAuthenticated) {
            router.replace('/login');
        }
        if(!loading && isAuthenticated) {
            document.title = `${t('profile.pageTitle')} - ${user.name}`;
        }
    }, [isAuthenticated, loading, router, t]);

    // Don't render anything while loading or if not authenticated
    if (loading || !isAuthenticated) return null;

    const userNotFree = user.tier === 1 || user.tier === 2;
    const onTrial = !!user.plusTrialEndsAt;
    // A free month from inviting a friend: no card, no subscription.
    const onGift = !!user.plusGiftEndsAt;
    const unlimited = t('profile.unlimited');
    const tierName =
        user.tier === 0 ? t('profile.tierTypes.free') :
        user.tier === 1 ? t('profile.tierTypes.basic') :
        user.tier === 2 ? (user.lifetime ? `${t('profile.tierTypes.plus')} (lifetime)` : t('profile.tierTypes.plus')) :
        t('profile.tierTypes.unknown');
    const tierKey = user.tier === 1 ? 'basic' : user.tier === 2 ? 'plus' : 'free';

    const usage = [
        user.tier === 0 && {
            label: t('profile.weekSentencesRemaining'),
            value: user.weekSentencesRemaining !== undefined
                ? `${user.weekSentencesRemaining}/${user.weekSentencesTotal || 10}`
                : '0/10'
        },
        {
            label: t('profile.remainingSentenceAnalyses'),
            value: userNotFree ? unlimited : (user.remainingSentenceAnalyses ?? 0)
        },
        {
            label: t('profile.extendedTextAnalyses'),
            value: user.tier === 0
                ? `${Math.max(user.weekExtendedTextRemaining ?? 0, 0)}/${user.weekExtendedTextTotal ?? 0}`
                : unlimited
        },
        {
            label: t('profile.remainingAudioGenerations'),
            value: user.tier === 2 ? unlimited : (user.remainingAudioGenerations ?? 0)
        },
        {
            label: t('profile.remainingImageExtracts'),
            value: user.tier === 2 ? unlimited : (user.remainingImageExtracts ?? 0)
        },
        {
            label: t('profile.maxSavedSentences'),
            value: userNotFree ? unlimited : (user.maxSavedSentences ?? 0)
        },
        {
            label: t('profile.maxSavedWords'),
            value: userNotFree ? unlimited : (user.maxSavedWords ?? 0)
        }
    ].filter(Boolean);

    return (
        <Dashboard>
            <div className={profileStyles.profileContent}>
                <div className={profileStyles.profileHeader}>
                    <h1 className={profileStyles.pageTitle}>{t('profile.title')}</h1>
                    <button type="button" className={profileStyles.signOut} onClick={handleLogout}>
                        {t('profile.signOut')}
                    </button>
                </div>

                <section className={profileStyles.card}>
                    <div className={profileStyles.account}>
                        <div className={profileStyles.avatar}>{(user.name || '?').charAt(0).toUpperCase()}</div>
                        <div className={profileStyles.accountText}>
                            <strong>{user.name}</strong>
                            <span>{user.email}</span>
                        </div>
                        <span className={`${profileStyles.planChip} ${profileStyles[tierKey]}`}>{tierName}</span>
                    </div>
                </section>

                <section className={profileStyles.card}>
                    <h2 className={profileStyles.sectionLabel}>{t('profile.userInfo')}</h2>
                    <div className={profileStyles.usageGrid}>
                        {usage.map((item) => (
                            <div key={item.label} className={profileStyles.usageItem}>
                                <span className={profileStyles.usageLabel}>{item.label}</span>
                                <span className={profileStyles.usageValue}>{item.value}</span>
                            </div>
                        ))}
                    </div>
                </section>

                <section className={profileStyles.card}>
                    <h2 className={profileStyles.sectionLabel}>{t('profile.tier')}</h2>
                    <p className={profileStyles.planText}>
                        <strong>{t(`profile.tierInfo.${tierKey}.title`)}:</strong> {t(`profile.tierInfo.${tierKey}.description`)}
                    </p>
                    {user.lifetime && (
                        <p className={profileStyles.planText}>
                            {user.lifetimeOldPlanOpen
                                ? 'You have lifetime Plus. Your old subscription is still open until its paid period ends. Use Manage subscription to check that it won\'t renew.'
                                : 'You have lifetime Plus. There is no subscription to renew or cancel.'}
                        </p>
                    )}
                    {(user.paymentFailed || cardNote) && (
                        <p className={profileStyles.planText} role="alert">
                            {cardNote?.text || (playApp
                                ? <><strong>Your last payment didn&apos;t go through,</strong> so Plus is paused. Stripe will try again over the next days.</>
                                : <><strong>Your last payment didn&apos;t go through,</strong> so Plus is paused. Stripe will try again over the next days, or update your card and we&apos;ll charge it right away.</>)}
                            {!playApp && (!cardNote || cardNote.retry) && user.paymentFailed && (
                                <>{' '}<button type="button" className={profileStyles.switchLink} onClick={() => openFixCard('profile')}>Update card</button></>
                            )}
                        </p>
                    )}
                    {onTrial && (
                        <p className={profileStyles.planText}>
                            Your free Plus trial ends {new Date(user.plusTrialEndsAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}. Choose a plan on the pricing page to keep Plus after that.
                        </p>
                    )}
                    {onGift && (
                        <p className={profileStyles.planText}>
                            Plus is free until {new Date(user.plusGiftEndsAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}, from inviting a friend. There is no card on file and nothing to cancel.
                        </p>
                    )}
                    {yearly && !playApp && (
                        <p className={profileStyles.planText}>
                            <strong>Pay yearly:</strong> {formatPrice(yearly.to.amount / 100)} a year for {yearly.to.plan}.{' '}
                            <button type="button" className={profileStyles.switchLink} onClick={() => setSwitchOpen(true)}>Switch to yearly</button>
                        </p>
                    )}
                    {switchOpen && <SwitchPlanSheet priceId={yearlyPrice} from="profile" onClose={() => setSwitchOpen(false)} />}
                    <div className={profileStyles.planLinks}>
                        <Link href="/pricing">{t('profile.tierInfo.moreDetails')} Pricing page</Link>
                        {!playApp && (user.paymentFailed || (userNotFree && !onTrial && !onGift && (!user.lifetime || user.lifetimeOldPlanOpen))) && (
                            <a href="https://billing.stripe.com/p/login/fZe9EtgcAgFe6UU5kk" target="_blank" rel="noreferrer">
                                {t('profile.manageSubscriptionLink')}
                            </a>
                        )}
                    </div>
                </section>

                {!playApp && <InviteSection />}

                {user.tier != 2 && !user.feedbackAudioCreditRedeemed && (
                    <section className={profileStyles.bonusAlert}>
                        <h3>{t('profile.bonusAlert.title')}</h3>
                        <p>
                            {t('profile.bonusAlert.description')} <Link href="/feedback">feedback page</Link>
                        </p>
                    </section>
                )}

                <p className={profileStyles.settingsMessage}>
                    {t('profile.settingsMoved')}
                </p>
                <p className={profileStyles.settingsMessage}>
                    <Link href="/delete-account" className={profileStyles.deleteLink}>Delete account</Link>
                </p>
            </div>
        </Dashboard>
    );
};

export default Profile;
