// A payer whose last charge failed (user.paymentFailed): open Stripe's page to
// change the card. Stripe sends them back to /profile?card=updated, which
// retries the charge (server/utils/fixCard.js).
import { track } from '@/lib/analytics';
import { isPlayStoreApp } from '@/lib/pwa';

export async function openFixCard(where) {
    // No payment pages from inside the Play Store app (Google Play policy).
    if (isPlayStoreApp()) return false;
    track('payment_fix_click', { where });
    try {
        const res = await fetch('/api/subscription/fix-card', { method: 'POST', credentials: 'include' });
        const data = await res.json().catch(() => ({}));
        if (data?.success && data.url) {
            window.location.href = data.url;
            return true;
        }
    } catch {}
    // The Stripe billing sign-in still works without our session.
    window.location.href = 'https://billing.stripe.com/p/login/fZe9EtgcAgFe6UU5kk';
    return false;
}

export async function retryFailedPayment() {
    try {
        const res = await fetch('/api/subscription/retry-payment', { method: 'POST', credentials: 'include' });
        const data = await res.json().catch(() => ({}));
        return data?.status || 'error';
    } catch {
        return 'error';
    }
}
