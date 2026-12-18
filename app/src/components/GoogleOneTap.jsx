'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { ensureGoogleIdentity } from '@/lib/googleIdentity';
import { isGoogleBlocked } from '@/lib/inAppBrowser';

// Google's one-tap "Continue as …" prompt for signed-out visitors, on every
// page except the ones that already ask (login, sign-up) or where it would get
// in the way. Before this it only appeared on pages that render a Google
// button (GoogleSignInButton calls prompt()), so the home page and most search
// landings never offered the one-tap sign-up. Google rate-limits the prompt by
// itself after someone closes it, so it won't nag.
const CLIENT_ID = '404846185478-rg9vrit25ke3kbkfbntcadb69c79mv2q.apps.googleusercontent.com';
const SKIP = /^\/(login|register|forgot|reset|verify|admin|pricing|success|cancel|unsubscribe)(\/|$)/;
// Phrase, grammar, learn and lyric pages are the mobile LCP templates. They
// do not render a Google button on first paint, so they never load gsi/client.
const CONTENT = /^\/(?:phrases|how-to-say|grammar|learn|lyrics)(?:\/|$)|^\/japanese\/(?:grammar|phrases)(?:\/|$)/;
const DELAY_MS = 6000;
// Paid visitors (Reddit ads) land on these pages cold. A Google sheet sliding
// over the demo before they've tried it reads as spam, so on an ad visit the
// landing pages stay clear; the prompt can still show on later pages.
const AD_LANDINGS = /^\/(korean-sentence-analyzer|japanese-sentence-analyzer|phrases\/)/;
const fromAd = () => {
    try {
        const q = new URLSearchParams(window.location.search);
        const medium = (q.get('utm_medium') || '').toLowerCase();
        if (['paid', 'cpc', 'ads', 'paid_social'].includes(medium) || q.get('rdt_cid')) sessionStorage.setItem('hanbok_ad_visit', '1');
        return sessionStorage.getItem('hanbok_ad_visit') === '1';
    } catch {
        return false;
    }
};

export default function GoogleOneTap() {
    const { isAuthenticated, loading, login } = useAuth();
    const pathname = usePathname();

    useEffect(() => {
        if (loading || isAuthenticated || SKIP.test(pathname || '') || CONTENT.test(pathname || '')) return;
        if (AD_LANDINGS.test(pathname || '') && fromAd()) return;
        // Google refuses sign-in inside iPhone Instagram/Facebook webviews (lib/inAppBrowser).
        if (isGoogleBlocked()) return;
        let cancelled = false;
        const timer = setTimeout(() => {
            ensureGoogleIdentity().then((ok) => {
                if (cancelled || !ok || !window.google?.accounts?.id) return;
                window.google.accounts.id.initialize({
                    client_id: CLIENT_ID,
                    callback: (response) => login(response),
                    context: 'signup',
                    itp_support: true,
                    use_fedcm_for_prompt: true,
                    cancel_on_tap_outside: false,
                });
                window.google.accounts.id.prompt();
            });
        }, DELAY_MS);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [loading, isAuthenticated, pathname, login]);

    return null;
}
