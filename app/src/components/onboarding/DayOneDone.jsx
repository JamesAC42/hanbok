'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import InterstitialFrame from '@/components/interstitials/InterstitialFrame';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';
import { setMorningEmail } from '@/lib/onboarding';
import { installMode, promptInstall } from '@/lib/pwa';
import styles from '@/styles/components/dayone.module.scss';

const Flame = () => (
    <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
        <path d="M12 2c1 3.5 5 5.5 5 11a5 5 0 0 1-10 0c0-2.4 1.2-4 2.4-5.2.2 1.7 1 2.7 2.1 3.2C11 8.6 11 5.4 12 2z" fill="currentColor" />
    </svg>
);

// Once per account, after the first words are saved from the plan's first
// line: what happens tomorrow, a reminder, and the app.
export default function DayOneDone({ words, onClose }) {
    const { user, updateOnboarding } = useAuth();
    const router = useRouter();
    const plan = user?.onboarding || {};
    const offerEmail = !!plan.emailOffer && plan.state === 'done';
    const [remind, setRemind] = useState(!!plan.morningEmail);
    const [install, setInstall] = useState(null);

    useEffect(() => {
        setInstall(installMode());
        track('day1_view', { saved: words.length, email: plan.morningEmail ? 'on' : 'off' });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const toggleRemind = (on) => {
        setRemind(on);
        track('day1_remind', { on: on ? 1 : 0 });
        setMorningEmail(on)
            .then((data) => { if (data?.success) updateOnboarding({ ...plan, morningEmail: on }); })
            .catch(() => {});
    };

    const add = async () => {
        track('day1_install', { mode: install });
        const result = await promptInstall();
        if (result === 'accepted') setInstall('installed');
    };

    const close = (how) => {
        track('day1_close', { how });
        onClose();
        if (how === 'done') router.push('/home');
    };

    const n = words.length;
    return (
        <InterstitialFrame labelledBy="day-one-title" onClose={() => close('x')} tone="read">
            <div className={styles.wrap}>
                <div className={styles.badge}><Flame /><span>Day 1</span></div>
                <h2 id="day-one-title" className={styles.title}>First day done</h2>
                <p className={styles.sub}>
                    You saved {n === 1 ? '1 word' : `${n} words`}. Tomorrow {n === 1 ? 'it comes' : 'they come'} back for a one-minute review.
                </p>
                <ul className={styles.words}>
                    {words.slice(0, 6).map((w) => (
                        <li key={w.word}>
                            <strong lang={w.lang}>{w.word}</strong>
                            {w.meaning && <span>{w.meaning}</span>}
                        </li>
                    ))}
                </ul>

                {offerEmail && (plan.morningEmail ? (
                    <p className={styles.set}>Tomorrow at 8 AM your lines and these words come to your inbox.</p>
                ) : (
                    <label className={styles.option}>
                        <span className={styles.optionText}>
                            <strong>Remind me tomorrow</strong>
                            <small>One email at 8 AM with your lines and these words.</small>
                        </span>
                        <input type="checkbox" checked={remind} onChange={(e) => toggleRemind(e.target.checked)} />
                        <i className={styles.switch} aria-hidden="true" />
                    </label>
                ))}

                {(install === 'prompt' || install === 'ios') && (
                    <div className={styles.option}>
                        <img src="/icons/icon-192.png" alt="" width="44" height="44" className={styles.appIcon} />
                        <span className={styles.optionText}>
                            <strong>Put Hanbok on your phone</strong>
                            <small>{install === 'ios' ? 'Tap Share, then Add to Home Screen. It opens like an app.' : 'Opens like an app, one tap from your home screen.'}</small>
                        </span>
                        {install === 'prompt' && <button type="button" className={styles.add} onClick={add}>Add</button>}
                    </div>
                )}

                <div className={styles.actions}>
                    <button type="button" className={styles.primary} onClick={() => close('keep')} autoFocus>Keep going</button>
                    <button type="button" className={styles.secondary} onClick={() => close('done')}>Done for today</button>
                </div>
            </div>
        </InterstitialFrame>
    );
}
