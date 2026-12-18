'use client';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import { useInAppBrowser } from '@/lib/inAppBrowser';
import Tiger from '@/components/Tiger';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/learn.module.scss';

// Sign-up nudge for visitors who land on a search page. Hidden once signed in.
export default function SignUpCta({ title, source }) {
    const inApp = useInAppBrowser();
    const { user, loading } = useAuth();
    if (loading || user) return null;
    return (
        <section className={styles.signUp} aria-labelledby={`signup-${source}`} data-signup-card="cta">
            <Tiger pose="celebrate" size={92} />
            <div className={styles.signUpBody}>
                <h2 className={styles.signUpTitle} id={`signup-${source}`}>{title || 'Learn Korean from the things you love'}</h2>
                <p>
                    A free Hanbok account turns every word you look up into a flashcard, breaks down
                    sentences from dramas, songs and texts, and keeps your streak going. No card needed.
                </p>
                <div className={styles.signUpActions}>
                    <div className={styles.signUpGoogle}>
                        <GoogleSignInButton text="signup_with" onSignIn={() => track('seo_signup_click', { source, method: 'google' })} />
                    </div>
                    {!inApp && (<Link href={loginHref(true)} className={styles.signUpEmail} data-signup="email" onClick={() => { rememberNext(); track('seo_signup_click', { source, method: 'email' }); }}>
                        Sign up with email
                    </Link>)}
                </div>
            </div>
        </section>
    );
}
