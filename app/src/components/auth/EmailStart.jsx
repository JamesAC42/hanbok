'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { track, getAttribution } from '@/lib/analytics';
import { markNewSignup } from '@/lib/firstBreakdown';
import styles from '@/styles/components/emailstart.module.scss';

// Shared by the Keep card under a breakdown (PhraseKeep) and the phrase-page
// word deck (DeckCard): a visitor gets the same side of the test in both.
// Dec 18 test, 50/50 per visitor: ask1 = Google button + "Sign up with email"
// link; email1 = one email box that makes the account right there (no password,
// server/controllers/auth/startEmail.js), Google under it. ?keep= forces one.
const KEEP_VARIANTS = ['ask1', 'email1'];
const KEEP_KEY = 'hanbokKeepVariant';
export const useKeepVariant = () => {
    const [v, setV] = useState('ask1');
    useEffect(() => {
        try {
            const want = new URLSearchParams(window.location.search).get('keep');
            if (KEEP_VARIANTS.includes(want)) { setV(want); return; }
            let kept = localStorage.getItem(KEEP_KEY);
            if (!KEEP_VARIANTS.includes(kept)) {
                kept = KEEP_VARIANTS[Math.floor(Math.random() * KEEP_VARIANTS.length)];
                localStorage.setItem(KEEP_KEY, kept);
            }
            setV(kept);
        } catch { /* private mode: the control */ }
    }, []);
    return v;
};

// email1: the account is made from the email alone and they're signed in, so
// PendingSaves turns the queued words into flashcards straight away.
export default function EmailStart({ onQueue, google, source, count, button = 'Keep my words' }) {
    const { fetchSession } = useAuth();
    const [email, setEmail] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null); // { message, signIn }

    const submit = async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError(null);
        onQueue('emailStart');
        try {
            const res = await fetch('/api/email-start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ email: email.trim(), attribution: getAttribution() }),
            });
            const data = await res.json().catch(() => ({}));
            if (data.success) {
                track('signup', { method: 'emailLink', v: 'email1', source, count });
                markNewSignup();
                await fetchSession?.();
                return;
            }
            track('keep_email_error', { exists: data.exists ? 1 : 0, source });
            setError({ message: data.message || 'Something went wrong. Please try again.', signIn: !!data.exists });
        } catch {
            setError({ message: 'Something went wrong. Please try again.' });
        }
        setBusy(false);
    };

    return (
        <div className={styles.form}>
            <form onSubmit={submit} data-signup="email-box">
                <input
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    placeholder="Your email"
                    aria-label="Your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
                <button type="submit" disabled={busy}>{busy ? 'Saving…' : button}</button>
            </form>
            {error && (
                <p className={styles.error} role="alert">
                    {error.message}{' '}
                    {error.signIn && <Link href={loginHref(true)} onClick={() => rememberNext()}>Sign in</Link>}
                </p>
            )}
            <p className={styles.note}>No password needed. We&apos;ll send one email to confirm it&apos;s you.</p>
            {google && <div className={styles.or}><span>or</span>{google}</div>}
        </div>
    );
}
