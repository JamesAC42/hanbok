'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import styles from '@/styles/components/signinerror.module.scss';

// Says so when a Google sign-in fails, wherever the visitor pressed it
// (One Tap, the wall, a Keep card). The login page has the email form
// right there, so it skips the link.
export default function SignInError() {
    const { signInError, clearSignInError } = useAuth();
    const onLogin = (usePathname() || '').startsWith('/login');

    useEffect(() => {
        if (!signInError) return undefined;
        const timer = setTimeout(clearSignInError, 15000);
        return () => clearTimeout(timer);
    }, [signInError, clearSignInError]);

    if (!signInError) return null;
    return (
        <div className={styles.toast} role="alert">
            <span>{signInError}</span>
            {!onLogin && (
                <Link href={loginHref(true)} className={styles.link} onClick={() => { rememberNext(); clearSignInError(); }}>Use email</Link>
            )}
            <button type="button" className={styles.close} onClick={clearSignInError} aria-label="Close">×</button>
        </div>
    );
}
