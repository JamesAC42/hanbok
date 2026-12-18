'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { ensureGoogleIdentity } from '@/lib/googleIdentity';
import { isGoogleBlocked } from '@/lib/inAppBrowser';
import { track } from '@/lib/analytics';

// Google's one-tap "Continue as …" prompt for signed-out visitors, on every
// page except the ones that already ask (login, sign-up) or where it would get
// in the way. Before this it only appeared on pages that render a Google
// button (GoogleSignInButton calls prompt()), so the home page and most search
// landings never offered the one-tap sign-up. Google rate-limits the prompt by
// itself after someone closes it, so it won't nag.
const CLIENT_ID = '404846185478-rg9vrit25ke3kbkfbntcadb69c79mv2q.apps.googleusercontent.com';
const SKIP = /^\/(login|register|forgot|reset|verify|admin|pricing|success|cancel|unsubscribe)(\/|$)/;
// Phrase, grammar, learn and lyric pages are the mobile LCP templates, and
// most search visitors land on one. From Dec 10 they skipped the prompt to
// keep gsi/client off first paint; since then most visitors were never asked
// to sign up at all. They get it again, late enough to stay clear of LCP.
const CONTENT = /^\/(?:phrases|how-to-say|grammar|learn|lyrics)(?:\/|$)|^\/japanese\/(?:grammar|phrases|how-to-say)(?:\/|$)/;
const DELAY_MS = 6000;
const CONTENT_DELAY_MS = 12000;
// Paid visitors land on these pages cold. A Google sheet sliding over the
// demo before they've tried it reads as spam, so on an ad visit the prompt
// waits longer instead of showing at 6 seconds.
const AD_DELAY_MS = 20000;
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
        if (loading || isAuthenticated || SKIP.test(pathname || '')) return;
        const page = AD_LANDINGS.test(pathname || '') && fromAd() ? 'ad' : CONTENT.test(pathname || '') ? 'content' : 'other';
        const delay = page === 'ad' ? AD_DELAY_MS : page === 'content' ? CONTENT_DELAY_MS : DELAY_MS;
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
                // The sign-up smoke test (tests/smoke) checks for this event.
                track('onetap_prompt', { page });
            });
        }, delay);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [loading, isAuthenticated, pathname, login]);

    return null;
}
