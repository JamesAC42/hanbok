import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import styles from '@/styles/components/limitreachedpopup.module.scss';
import { track } from '@/lib/analytics';
import Mascot from '@/components/Mascot';
import Link from 'next/link';
import { speakEvent } from '@/lib/speakEvents';
import WeeklyLimitPopup from '@/components/WeeklyLimitPopup';
import { useAuth } from '@/contexts/AuthContext';
import { isPlayStoreApp } from '@/lib/pwa';
import { PRICE_IDS, startCheckout } from '@/lib/checkout';
import { PLAN_PRICES, formatPrice } from '@/lib/plans';

// Friendly heads-up notices (not a hard stop) get the teaching pose.
const NOTICE_TYPES = ['first-five-used', 'fifteen-remaining', 'five-remaining'];

// The weekly breakdown limit has its own popup with one-tap checkout.
const LimitReachedPopup = (props) => (props.type === 'sentence-analyses'
    ? <WeeklyLimitPopup onClose={props.onClose} />
    : <OtherLimitPopup {...props} />);

const chargeDate = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

const OtherLimitPopup = ({ onClose, type = 'words' }) => {
    const router = useRouter();
    const { t } = useLanguage();
    const { user } = useAuth();
    const [busy, setBusy] = useState(false);
    // Hard stops (Plus feature, photo or saved-word limit) are a moment of need:
    // accounts that can still trial get a one-tap Plus trial instead of /pricing.
    const trialDays = !NOTICE_TYPES.includes(type) && typeof window !== 'undefined' && !isPlayStoreApp()
        ? (user?.plusCardTrialDays || 0) : 0;

    const getMessage = () => {
        switch (type) {
            case 'related-words':
                return {
                    title: t('limitReached.plusFeatureTitle'),
                    message: t('limitReached.relatedWordsMessage')
                };
            case 'image-extracts':
                return {
                    title: t('limitReached.imageExtractsTitle'),
                    message: t('limitReached.imageExtractsMessage')
                };
            case 'sentence-analyses':
                return {
                    title: t('limitReached.sentenceAnalysesTitle') || 'Weekly Sentence Analysis Limit Reached',
                    message: t('limitReached.sentenceAnalysesMessage') || 'You have used all 5 of your free weekly sentence analyses. Upgrade to Premium for unlimited analyses, or purchase an additional 100 analyses for just $1.'
                };
            case 'first-five-used':
                return {
                    title: t('limitReached.firstFiveUsedTitle') || 'Weekly Sentence Analysis Usage',
                    message: t('limitReached.firstFiveUsedMessage') || 'You have used 5 out of your 10 free weekly sentence analyses. Consider upgrading to Premium for unlimited analyses.'
                };
            case 'fifteen-remaining':
                return {
                    title: t('limitReached.fifteenRemainingTitle') || 'Weekly Sentence Analysis Update',
                    message: t('limitReached.fifteenRemainingMessage') || 'You have 15 sentence analyses remaining for this week. Upgrade to Premium for unlimited analyses.'
                };
            case 'five-remaining':
                return {
                    title: t('limitReached.fiveRemainingTitle') || 'Weekly Sentence Analysis Alert',
                    message: t('limitReached.fiveRemainingMessage') || 'You only have 5 sentence analyses remaining for this week. Upgrade to Premium or purchase additional analyses.'
                };
            default:
                return {
                    title: t('limitReached.storageTitle'),
                    message: t('limitReached.storageMessage').replace('{type}', type)
                };
        }
    };

    useEffect(() => {
        track('limit_hit', { type, trialOffered: trialDays ? 1 : 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [type]);

    const startTrial = async () => {
        if (busy) return;
        setBusy(true);
        track('limit_upgrade_click', { type, option: 'plus_monthly_trial', trialOffered: 1 });
        const ok = await startCheckout(PRICE_IDS.PLUS_SUBSCRIPTION, { offer: 'featureTrial', where: type });
        if (!ok) { router.push('/pricing'); onClose(); }
    };

    const handleUpgradeClick = () => {
        track('limit_upgrade_click', { type });
        router.push('/pricing');
        onClose();
    };

    const { title, message } = getMessage();

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div 
                className={styles.popup} 
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="limit-popup-title"
            >
                <button className={styles.closeButton} onClick={onClose} aria-label={t('common.close')}>×</button>
                <div className={styles.art}>
                    <Mascot pose={NOTICE_TYPES.includes(type) ? 'teach' : 'think'} size={96} />
                </div>
                <h2 id="limit-popup-title">{title}</h2>
                <p>{message}</p>
                {type === 'sentence-analyses' && (
                    <p className={styles.speakNote}>
                        Paid plans also include speaking practice with Horang and Sora.{' '}
                        <Link href="/speak?from=limit" onClick={() => { speakEvent('promo_click', { where: 'analysis_limit' }); onClose(); }}>
                            Your free speaking minutes are still waiting →
                        </Link>
                    </p>
                )}
                {trialDays > 0 ? (
                    <>
                        <button type="button" className={styles.buyButton} onClick={startTrial} disabled={busy}>
                            {busy ? 'Opening checkout…' : `Try Plus free for ${trialDays} days`}
                        </button>
                        <p className={`${styles.fine} ${styles.ctaNote}`}>
                            $0 today. Then {formatPrice(PLAN_PRICES.plus.monthly)} a month from {chargeDate(trialDays)}, unless you cancel. We email you 3 days before.
                        </p>
                    </>
                ) : null}
                <div className={styles.buttons}>
                    <button 
                        data-upsell
                        className={trialDays > 0 ? styles.cancelButton : styles.upgradeButton}
                        onClick={handleUpgradeClick}
                    >
                        {t('limitReached.viewPricing')}
                    </button>
                    <button 
                        className={styles.cancelButton}
                        onClick={onClose}
                    >
                        {t('limitReached.maybeLater')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LimitReachedPopup; 