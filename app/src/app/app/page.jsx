'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import ContentPage from '@/components/ContentPage';
import Dashboard from '@/components/Dashboard';
import Footer from '@/components/Footer';
import { track } from '@/lib/analytics';
import { installMode, isAndroid, isIOS, logInstallEvent, onInstallChange, promptInstall } from '@/lib/pwa';
import base from '@/styles/pages/extension.module.scss';
import styles from '@/styles/pages/app.module.scss';

// /app: how to install Hanbok as an app. Linked from the sidebar, the footer
// and the install card (components/interstitials/InstallCard.jsx).

const ICONS = {
    screen: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3" fill="currentColor"/><rect x="8" y="5" width="8" height="12" rx="1" fill="#fff" opacity=".9"/></svg>,
    tap: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2.4" fill="currentColor"/><rect x="13" y="3" width="8" height="8" rx="2.4" fill="currentColor" opacity=".45"/><rect x="3" y="13" width="8" height="8" rx="2.4" fill="currentColor" opacity=".45"/><rect x="13" y="13" width="8" height="8" rx="2.4" fill="currentColor" opacity=".45"/></svg>,
    account: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="currentColor"/><path d="M4 20.5c.8-4 4-6.2 8-6.2s7.2 2.2 8 6.2z" fill="currentColor"/></svg>,
};

const FEATURES = [
    { key: 'read', icon: ICONS.screen, title: 'Opens full screen', text: 'No address bar and no tabs. Just Hanbok, with more room for your sentences.' },
    { key: 'und', icon: ICONS.tap, title: 'One tap away', text: 'Hanbok sits on your home screen next to your other apps. Press and hold the icon to jump straight to Analyze or Review.' },
    { key: 'keep', icon: ICONS.account, title: 'Same account, same plan', text: 'Everything you saved is already there. Your words, cards and plan are the same as on the website.' },
];

const DEVICES = [
    {
        key: 'android',
        label: 'Android',
        steps: [
            { title: 'Open hanbokstudy.com in Chrome', text: 'Other browsers work too, but Chrome makes it easiest.' },
            { title: 'Tap the menu', text: 'The three dots in the top right corner.' },
            { title: 'Tap "Install app"', text: 'On some phones it says "Add to Home screen". Then tap Install.' },
        ],
    },
    {
        key: 'iphone',
        label: 'iPhone and iPad',
        steps: [
            { title: 'Open hanbokstudy.com in Safari', text: 'On iOS 16.4 or later, Chrome and Edge work as well.' },
            { title: 'Tap the Share button', text: 'The square with an arrow pointing up, at the bottom of the screen (top right on iPad).' },
            { title: 'Tap "Add to Home Screen"', text: 'Scroll down the list if you don’t see it, then tap Add.' },
        ],
    },
    {
        key: 'computer',
        label: 'Computer',
        steps: [
            { title: 'Open hanbokstudy.com in Chrome or Edge', text: 'On Windows, Mac, Linux or a Chromebook.' },
            { title: 'Click the install icon', text: 'It’s at the right end of the address bar: a small screen with a down arrow.' },
            { title: 'Click Install', text: 'Hanbok opens in its own window and shows up in your Start menu or Dock.' },
        ],
    },
];

const FAQ = [
    { q: 'Is it free?', a: <>Yes. Installing costs nothing. You use the same account, and breakdowns follow the same limits as your plan.</> },
    { q: 'Is it in the App Store or Google Play?', a: <>Not yet. You install it straight from this website, which takes a few seconds and needs no store account.</> },
    { q: 'Does it work offline?', a: <>Not yet. Breaking down a sentence needs an internet connection, so the app does too.</> },
    { q: 'How do I remove it?', a: <>Like any other app. Press and hold the icon and choose Remove or Uninstall. Your account and saved words stay safe.</> },
];

const AppPage = () => {
    const { user, loading: authLoading } = useAuth();
    // Public shell on the server and while auth is still loading (user is null).
    // Dashboard only after hydration, once a signed-in user is known.
    // The page body stays a child either way — never an empty stand-in.
    const isPublic = !user;
    const Shell = user ? Dashboard : ContentPage;
    const [mode, setMode] = useState(null);
    const [device, setDevice] = useState('android');
    const [result, setResult] = useState(null);

    useEffect(() => {
        const update = () => setMode(installMode());
        update();
        setDevice(isIOS() ? 'iphone' : isAndroid() ? 'android' : 'computer');
        track('app_page_view', { mode: installMode() || 'none' });
        return onInstallChange(update);
    }, []);

    const install = async () => {
        track('app_install_click', { from: 'app_page', mode: mode || 'none' });
        if (mode === 'prompt') {
            logInstallEvent('card_click', { from: 'app_page' });
            const outcome = await promptInstall();
            track('app_install_prompt', { outcome, from: 'app_page' });
            if (outcome !== 'unavailable') logInstallEvent(`prompt_${outcome}`, { from: 'app_page' });
            setResult(outcome);
            return;
        }
        if (mode === 'ios') logInstallEvent('ios_steps', { from: 'app_page' });
        document.getElementById('install-steps')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const current = DEVICES.find((d) => d.key === device) || DEVICES[0];

    return (
        <Shell>
            <div className={`${base.page} ${isPublic ? base.publicPage : ''}`}>
                <div className={base.content}>
                    <section className={base.hero}>
                        <div className={styles.heroIcon} aria-hidden="true">
                            <img src="/icons/icon-192.png" alt="" width="132" height="132" />
                        </div>
                        <div className={base.heroText}>
                            <span className={base.eyebrow}>Hanbok app</span>
                            <h1>Put Hanbok on your home screen</h1>
                            <p>
                                Install Hanbok on your phone or computer. It opens in its own window,
                                full screen, and keeps you signed in.
                            </p>
                            <div className={base.heroActions}>
                                {mode === 'installed' ? (
                                    <span className={base.installedNote}>
                                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                                        You&apos;re using the app right now
                                    </span>
                                ) : result === 'accepted' ? (
                                    <span className={base.installedNote}>
                                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                                        Installed. Look for Hanbok on your home screen.
                                    </span>
                                ) : (
                                    <>
                                        <button type="button" className={`${base.installButton} ${base.installBig}`} onClick={install}>
                                            {mode === 'prompt' ? 'Install the app' : 'Show me how'}
                                        </button>
                                        <span className={base.heroSmall}>Free. Takes a few seconds.</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </section>

                    <section aria-labelledby="features-heading">
                        <h2 id="features-heading" className={base.sectionTitle}>Why install it</h2>
                        <div className={base.features}>
                            {FEATURES.map((f) => (
                                <article key={f.key} className={`${base.feature} ${base[`feature_${f.key}`]}`}>
                                    <span className={base.featureIcon}>{f.icon}</span>
                                    <h3>{f.title}</h3>
                                    <p>{f.text}</p>
                                </article>
                            ))}
                        </div>
                    </section>

                    <section id="install-steps" className={base.card} aria-labelledby="steps-heading">
                        <h2 id="steps-heading" className={base.sectionTitle}>How to install</h2>
                        <div className={styles.tabs} role="tablist" aria-label="Your device">
                            {DEVICES.map((d) => (
                                <button
                                    key={d.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={d.key === device}
                                    className={d.key === device ? styles.tabOn : ''}
                                    onClick={() => setDevice(d.key)}
                                >
                                    {d.label}
                                </button>
                            ))}
                        </div>
                        <ol className={base.steps} role="tabpanel">
                            {current.steps.map((s, i) => (
                                <li key={s.title}>
                                    <span className={base.stepNumber}>{i + 1}</span>
                                    <div>
                                        <strong>{s.title}</strong>
                                        <span>{s.text}</span>
                                    </div>
                                </li>
                            ))}
                        </ol>
                        {!user && !authLoading && (
                            <p className={base.stepsNote}>
                                No Hanbok account yet? <Link href="/login">Create one for free</Link>.
                            </p>
                        )}
                    </section>

                    <section className={base.card} aria-labelledby="faq-heading">
                        <h2 id="faq-heading" className={base.sectionTitle}>Questions</h2>
                        <dl className={base.faq}>
                            {FAQ.map((item) => (
                                <div key={item.q} className={base.faqItem}>
                                    <dt>{item.q}</dt>
                                    <dd>{item.a}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                </div>
            </div>
            {isPublic && <Footer />}
        </Shell>
    );
};

export default AppPage;
