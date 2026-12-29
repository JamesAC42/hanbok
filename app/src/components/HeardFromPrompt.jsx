'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';
import { onboardingBusy } from '@/lib/onboarding';
import Mascot from '@/components/Mascot';
import styles from '@/styles/components/heardfromprompt.module.scss';

// A small one-tap "How did you find Hanbok?" card for new learners who didn't
// answer at signup (Google sign-in from a popup, or skipped the optional
// question). It sits in the corner instead of covering the page, shows once per
// account, and either answer or "Skip" puts it away for good.
const OPTIONS = [
    { value: 'tiktok', label: 'TikTok' },
    { value: 'instagram', label: 'Instagram' },
    { value: 'youtube', label: 'YouTube' },
    { value: 'search', label: 'Google search' },
    { value: 'reddit', label: 'Reddit' },
    { value: 'friend', label: 'A friend' },
    { value: 'discord', label: 'Discord' },
    { value: 'other', label: 'Somewhere else' },
];
const ASK_WITHIN_DAYS = 14;
const DELAY_MS = 4000;
// A breakdown is what they came for, and on a phone this card covers half of
// it: let them read first, and never open over a word's details where those
// are a sheet (analysis.module.scss sidebarColumn, 1200px).
const READING_DELAY_MS = 45000;
const RETRY_MS = 10000;
const reading = () => window.matchMedia('(max-width: 1200px)').matches && !!document.querySelector('[data-word-open]');
const storageKey = (userId) => `heardFromAsked:${userId}`;

const alreadyAsked = (userId) => {
    try {
        return !!localStorage.getItem(storageKey(userId));
    } catch {
        return true;
    }
};

const markAsked = (userId) => {
    try {
        localStorage.setItem(storageKey(userId), '1');
    } catch {}
};

const HeardFromPrompt = () => {
    const { user, loading } = useAuth();
    const pathname = usePathname();
    const [state, setState] = useState('hidden'); // hidden | asking | thanks

    useEffect(() => {
        if (loading || !user || user.heardFrom || state !== 'hidden') return;
        // Leave the front door, login and reading pages alone.
        if (pathname === '/' || /^\/(login|learn|lyrics|pricing|updates)(\/|$)/.test(pathname || '')) return;
        const created = user.dateCreated ? new Date(user.dateCreated) : null;
        if (!created || Date.now() - created.getTime() > ASK_WITHIN_DAYS * 24 * 60 * 60 * 1000) return;
        if (alreadyAsked(user.userId)) return;
        // The first-run plan is on screen (components/onboarding): ask later.
        if (onboardingBusy()) return;

        let timer;
        const ask = () => {
            if (onboardingBusy()) return;
            if (reading()) timer = setTimeout(ask, RETRY_MS);
            else setState('asking');
        };
        timer = setTimeout(ask, (pathname || '').startsWith('/sentence') ? READING_DELAY_MS : DELAY_MS);
        return () => clearTimeout(timer);
    }, [loading, user?.userId, user?.heardFrom, pathname, state]);

    if (state === 'hidden' || !user) return null;

    const answer = (value) => {
        markAsked(user.userId);
        setState('thanks');
        track('heard_from', { source: value });
        fetch('/api/user/heard-from', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ heardFrom: value }),
        }).catch(() => {});
        setTimeout(() => setState('hidden'), 1800);
    };

    const skip = () => {
        markAsked(user.userId);
        setState('hidden');
    };

    return (
        <aside className={styles.card} role="dialog" aria-labelledby="heard-from-title" data-corner-card="">
            <div className={styles.head}>
                <Mascot pose={state === 'thanks' ? 'celebrate' : 'think'} size={52} />
                <div>
                    <h2 id="heard-from-title">
                        {state === 'thanks' ? 'Thank you!' : 'Quick question'}
                    </h2>
                    <p>
                        {state === 'thanks'
                            ? 'That helps us find more learners like you.'
                            : 'How did you find Hanbok?'}
                    </p>
                </div>
                {state === 'asking' && (
                    <button type="button" className={styles.close} onClick={skip} aria-label="Close">×</button>
                )}
            </div>
            {state === 'asking' && (
                <>
                    <div className={styles.chips}>
                        {OPTIONS.map((option) => (
                            <button key={option.value} type="button" onClick={() => answer(option.value)}>
                                {option.label}
                            </button>
                        ))}
                    </div>
                    <button type="button" className={styles.skip} onClick={skip}>Skip</button>
                </>
            )}
        </aside>
    );
};

export default HeardFromPrompt;
