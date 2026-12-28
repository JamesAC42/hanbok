'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import ContentPage from '@/components/ContentPage';
import Dashboard from '@/components/Dashboard';
import Footer from '@/components/Footer';
import { rememberNext } from '@/lib/anonSentences';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/deleteAccount.module.scss';

// /delete-account: delete your account yourself. Linked from the profile page
// and from the Play Store listing (Google Play requires both an in-app way and
// a web page). The server side is server/controllers/deleteAccount.js.

const CONFIRM = 'DELETE';

const DeleteAccountPage = () => {
    const { user, loading } = useAuth();
    const [typed, setTyped] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [done, setDone] = useState(false);

    useEffect(() => {
        if (new URLSearchParams(window.location.search).has('done')) setDone(true);
    }, []);

    const Shell = user ? Dashboard : ContentPage;
    const ready = typed.trim().toUpperCase() === CONFIRM;
    const paying = user && (user.tier === 1 || user.tier === 2) && !user.plusTrialEndsAt && !user.plusGiftEndsAt && !user.lifetime;

    const remove = async () => {
        if (!ready || busy) return;
        setBusy(true);
        setError('');
        try {
            const res = await fetch('/api/account/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ confirm: typed }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) throw new Error(data.error || 'Something went wrong. Please try again.');
            track('account_deleted');
            // A full reload clears the signed-in state everywhere.
            window.location.replace('/delete-account?done');
        } catch (e) {
            setError(e.message);
            setBusy(false);
        }
    };

    const signIn = () => rememberNext('/delete-account');

    return (
        <Shell>
            <div className={styles.wrap}>
                <span className={styles.eyebrow}>Account</span>
                <h1 className={styles.title}>Delete your Hanbok account</h1>
                <p className={styles.lead}>
                    You can delete your account and everything saved in it at any time, from the app or this website.
                    It happens right away and can&apos;t be undone.
                </p>

                {!done && <div className={styles.grid}>
                    <section className={styles.card}>
                        <h2>What gets deleted</h2>
                        <ul>
                            <li>Your account, name and email</li>
                            <li>Sentences you broke down and your history</li>
                            <li>Saved words, flashcards, decks and folders</li>
                            <li>Tutor chats, Speak and Compose practice</li>
                            <li>Lyric comments, votes and favorites</li>
                            <li>Feedback and survey answers</li>
                        </ul>
                    </section>
                    <section className={styles.card}>
                        <h2>What we keep</h2>
                        <p>
                            Records of payments you made (date, amount, plan), because tax law requires it.
                            They are not linked to anything else and are never used to contact you.
                        </p>
                        <p>
                            A paid plan is cancelled when you delete your account, so you won&apos;t be charged again.
                        </p>
                    </section>
                    <section className={`${styles.card} ${styles.wide}`}>
                        <h2>Delete some data and keep your account</h2>
                        <p>You can remove these yourself in the app at any time:</p>
                        <ul>
                            <li>Sentences and texts in your history (one at a time, or clear it all from your Library)</li>
                            <li>Tutor chats</li>
                            <li>Saved words, sentences and grammar points, and Library folders</li>
                            <li>Your lyric comments and favorite songs</li>
                        </ul>
                        <p>
                            Removing history and tutor chats takes them out of your account but doesn&apos;t erase them from our
                            database. To have specific data erased for good without deleting your account, email{' '}
                            <a href="mailto:admin@hanbokstudy.com?subject=Delete%20some%20of%20my%20data">admin@hanbokstudy.com</a>{' '}
                            from the email on your account and tell us what to remove. We&apos;ll do it within 7 days and reply when it&apos;s done.
                        </p>
                    </section>
                </div>}

                {done ? (
                    <section className={styles.done}>
                        <h2>Your account is deleted</h2>
                        <p>Everything saved in it is gone. Thanks for learning with Hanbok.</p>
                        <Link href="/" className={styles.primary}>Go to the home page</Link>
                    </section>
                ) : loading ? null : user ? (
                    <section className={styles.danger}>
                        <h2>Delete this account</h2>
                        <p>You&apos;re signed in as <span className={styles.who}>{user.email || user.name}</span>.</p>
                        {user.lifetime && (
                            <p className={styles.warn}>You have lifetime Plus. Deleting your account ends it for good, and it can&apos;t be moved to a new account.</p>
                        )}
                        {paying && (
                            <p className={styles.warn}>Your paid plan stops now and won&apos;t renew. If you only want to stop paying, cancel the plan instead from your profile page.</p>
                        )}
                        <label className={styles.label} htmlFor="confirm-delete">Type {CONFIRM} to confirm</label>
                        <div className={styles.row}>
                            <input
                                id="confirm-delete"
                                className={styles.input}
                                value={typed}
                                onChange={(e) => setTyped(e.target.value)}
                                autoComplete="off"
                                autoCapitalize="characters"
                                spellCheck={false}
                            />
                            <button type="button" className={styles.deleteBtn} disabled={!ready || busy} onClick={remove}>
                                {busy ? 'Deleting...' : 'Delete my account'}
                            </button>
                        </div>
                        {error && <p className={styles.error} role="alert">{error}</p>}
                    </section>
                ) : (
                    <section className={styles.danger}>
                        <h2>Sign in to delete your account</h2>
                        <p>Sign in with the account you want to delete. You&apos;ll come back here to confirm.</p>
                        <Link href="/login" onClick={signIn} className={styles.primary}>Sign in</Link>
                    </section>
                )}

                <p className={styles.small}>
                    Can&apos;t sign in? Email <a href="mailto:admin@hanbokstudy.com?subject=Delete%20my%20account">admin@hanbokstudy.com</a> from
                    the email on your account and we&apos;ll delete it within 7 days.
                </p>
            </div>
            {!user && <Footer />}
        </Shell>
    );
};

export default DeleteAccountPage;
