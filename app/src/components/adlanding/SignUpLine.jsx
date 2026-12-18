'use client';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/adlanding.module.scss';

// One quiet line under the final paste box: the account route, for people
// who'd rather sign up first. Hidden once signed in.
export default function SignUpLine({ source }) {
    const { user, loading } = useAuth();
    if (loading || user) return null;
    return (
        <p className={styles.finalAlt} data-signup-card="line">
            Or <Link href={loginHref(true)} data-signup="email" onClick={() => { rememberNext(); track('seo_signup_click', { source, method: 'final_link' }); }}>make a free account</Link> and save words as you go.
        </p>
    );
}
