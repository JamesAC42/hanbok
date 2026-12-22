'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';
import { openFixCard } from '@/lib/fixCard';
import { isPlayStoreApp } from '@/lib/pwa';
import styles from '@/styles/components/trialbanner.module.scss';

const DISMISS_KEY = 'hanbokPaymentFailedHidden';
// The profile shows its own note with the same button.
const HIDDEN_ON = /^\/(admin|profile)(\/|$)/;

const dismissedToday = () => {
    try { return localStorage.getItem(DISMISS_KEY) === new Date().toDateString(); } catch { return false; }
};

// Strip across the top for a payer whose last charge failed (user.paymentFailed):
// Plus is paused until a charge goes through, and one tap opens Stripe's card page.
const PaymentFailedBanner = () => {
    const { user } = useAuth();
    const pathname = usePathname() || '';
    const [hidden, setHidden] = useState(true);
    const [busy, setBusy] = useState(false);

    // Never in the Play Store app: no payment links there (Google Play policy).
    useEffect(() => { setHidden(dismissedToday() || isPlayStoreApp()); }, []);

    const show = !!user?.paymentFailed && !hidden && !HIDDEN_ON.test(pathname);

    useEffect(() => {
        if (show) track('payment_fix_view', { where: 'banner' });
    }, [show]);

    if (!show) return null;

    const dismiss = () => {
        try { localStorage.setItem(DISMISS_KEY, new Date().toDateString()); } catch {}
        setHidden(true);
        track('payment_fix_dismiss');
    };

    return (
        <div className={`${styles.banner} ${styles.alert}`} role="alert">
            <p className={styles.text}>
                <strong>Your last Plus payment didn&apos;t go through,</strong> so Plus is paused. Update your card to turn it back on.
            </p>
            <button type="button" className={styles.cta} disabled={busy} onClick={async () => { setBusy(true); await openFixCard('banner'); setBusy(false); }}>
                {busy ? 'Opening…' : 'Update card'}
            </button>
            <button type="button" className={styles.close} onClick={dismiss} aria-label="Hide until tomorrow">×</button>
        </div>
    );
};

export default PaymentFailedBanner;
