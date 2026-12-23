'use client';
import { useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { isAndroid, isPlayStoreApp, isStandalone } from '@/lib/pwa';
import { track } from '@/lib/analytics';
import styles from '@/styles/home/dashboardhome.module.scss';

// Asks Android visitors using Hanbok in the browser to join the Google Play
// closed test (Google needs 12+ testers opted in for 14 days in a row before
// the app can go public). Never shown inside the Play app or an installed copy.
// Turned on and off by ANDROID_TEST_CARD in server/config/flags.*.env.
export const TESTER_GROUP_URL = 'https://groups.google.com/g/hanbok-android-testers';
export const TESTER_OPTIN_URL = 'https://play.google.com/apps/testing/com.hanbokstudy.app';
const DISMISS_KEY = 'hanbokAndroidTestCardDismissed';

let configPromise = null;
const testCardOn = () => {
    if (!configPromise) {
        configPromise = fetch('/api/android-test-config')
            .then(r => (r.ok ? r.json() : null))
            .then(d => !!d?.on)
            .catch(() => false);
    }
    return configPromise;
};

const AndroidTestCard = ({ where = 'home' }) => {
    const [show, setShow] = useState(false);

    useEffect(() => {
        if (!isAndroid() || isPlayStoreApp() || isStandalone()) return undefined;
        try { if (localStorage.getItem(DISMISS_KEY)) return undefined; } catch { /* storage blocked */ }
        let gone = false;
        testCardOn().then((on) => {
            if (gone || !on) return;
            setShow(true);
            track('android_test_card_view', { where });
        });
        return () => { gone = true; };
    }, [where]);

    if (!show) return null;

    const dismiss = () => {
        try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* storage blocked */ }
        track('android_test_card_dismiss', { where });
        setShow(false);
    };

    return (
        <section className={`${styles.card} ${styles.extensionCard}`} aria-labelledby="android-test-heading">
            <Mascot pose="celebrate" size={72} />
            <div>
                <h2 id="android-test-heading" className={styles.cardTitle}>Help us test the Android app</h2>
                <p>
                    Hanbok is coming to Google Play. Google needs a group of testers to keep the test app installed
                    for 14 days before it can go public. Same Hanbok, same account.
                </p>
                <ol className={styles.testSteps}>
                    <li>Join the tester group with the Google account on this phone.</li>
                    <li>Open the test link, tap Become a tester, then install Hanbok from Google Play.</li>
                </ol>
                <div className={styles.extensionActions}>
                    <a href={TESTER_GROUP_URL} target="_blank" rel="noopener noreferrer" className={styles.extensionButton}
                        onClick={() => track('android_test_card_click', { where, step: 'group' })}>Join the tester group</a>
                    <a href={TESTER_OPTIN_URL} target="_blank" rel="noopener noreferrer" className={styles.extensionLink}
                        onClick={() => track('android_test_card_click', { where, step: 'optin' })}>Open the test link</a>
                    <button type="button" className={styles.extensionDismiss} onClick={dismiss}>Not now</button>
                </div>
                <p className={styles.testFine}>
                    As a thank-you, everyone who stays in the test for the full 14 days gets a free month of Plus.
                    Open everywhere except the EU, Iceland, Liechtenstein and Norway.</p>
            </div>
        </section>
    );
};

export default AndroidTestCard;
