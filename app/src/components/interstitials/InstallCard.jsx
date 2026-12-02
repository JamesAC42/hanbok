'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { track } from '@/lib/analytics';
import { logInstallEvent, promptInstall } from '@/lib/pwa';
import survey from '@/styles/components/appSurvey.module.scss';
import styles from '@/styles/components/installCard.module.scss';

// "Put Hanbok on your home screen" corner card. Interstitials.jsx picks it
// once per browser, on phones where the app can be installed: Android Chrome
// (we open Chrome's own install dialog) and iPhone Safari (we show the Share >
// Add to Home Screen steps, since Safari has no install dialog).
const ShareIcon = () => (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className={styles.inlineIcon}>
        <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M7 11H5.5v9.5h13V11H17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
);

const InstallCard = ({ mode, onClose }) => {
    const [step, setStep] = useState('ask'); // ask | ios | thanks

    useEffect(() => {
        track('app_install_card_view', { mode });
        logInstallEvent('card_view', { from: 'card' });
    }, [mode]);

    useEffect(() => {
        if (step !== 'thanks') return;
        const timer = setTimeout(onClose, 2400);
        return () => clearTimeout(timer);
    }, [step, onClose]);

    const install = async () => {
        track('app_install_click', { from: 'card', mode });
        logInstallEvent('card_click', { from: 'card' });
        if (mode === 'ios') {
            logInstallEvent('ios_steps', { from: 'card' });
            setStep('ios');
            return;
        }
        const outcome = await promptInstall();
        track('app_install_prompt', { outcome, from: 'card' });
        if (outcome !== 'unavailable') logInstallEvent(`prompt_${outcome}`, { from: 'card' });
        if (outcome === 'accepted') setStep('thanks');
        else onClose();
    };

    const dismiss = () => {
        if (step === 'ask') {
            track('app_install_dismiss', { mode });
            logInstallEvent('card_dismiss', { from: 'card' });
        }
        onClose();
    };

    const title = step === 'thanks' ? 'Installed' : 'Get the Hanbok app';

    return (
        <aside className={survey.card} role="dialog" aria-labelledby="install-card-title" data-corner-card="">
            <div className={survey.head}>
                <img src="/icons/icon-192.png" alt="" width="52" height="52" className={styles.appIcon} />
                <div>
                    <h2 id="install-card-title">{title}</h2>
                    {step === 'ask' && <p>Put Hanbok on your home screen. It opens full screen, like your other apps.</p>}
                    {step === 'thanks' && <p>Look for Hanbok on your home screen.</p>}
                    {step === 'ios' && <p>Two taps in Safari:</p>}
                </div>
                {step !== 'thanks' && (
                    <button type="button" className={survey.close} onClick={dismiss} aria-label="Close">×</button>
                )}
            </div>
            {step === 'ask' && (
                <div className={survey.choices}>
                    <button type="button" className={survey.primary} onClick={install}>Install</button>
                    <button type="button" onClick={dismiss}>Not now</button>
                </div>
            )}
            {step === 'ios' && (
                <>
                    <ol className={styles.iosSteps}>
                        <li><span className={styles.num}>1</span><span>Tap <ShareIcon /> <b>Share</b> at the bottom of the screen</span></li>
                        <li><span className={styles.num}>2</span><span>Tap <b>Add to Home Screen</b>, then <b>Add</b></span></li>
                    </ol>
                    <div className={styles.iosFoot}>
                        <Link href="/app#install-steps" onClick={onClose}>More help</Link>
                        <button type="button" onClick={onClose}>Got it</button>
                    </div>
                </>
            )}
        </aside>
    );
};

export default InstallCard;
