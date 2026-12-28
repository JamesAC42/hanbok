'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { countdownLabel } from '@/lib/plans';
import { isPrivatePath } from '@/lib/privatePages';
import { track } from '@/lib/analytics';

// Shared by the two places the Lifetime sale strip can appear: the fixed strip
// on app pages (components/SaleBanner) and the strip above the public header
// (components/SaleStrip), which the landing page draws on the server.

export const SALE_DISMISS_KEY = 'hanbokSaleBannerHidden';
const CACHE_KEY = 'hanbokSaleOffer';
const CACHE_MS = 10 * 60 * 1000;
// (/invite makes its own offer: 14 free days from a friend.)
const HIDDEN_ON = /^\/(admin|pricing|success|login|invite)(\/|$)/;

// Indexable lesson, phrase, grammar, lyric and analyzer pages. The offer fetch
// resolves after first paint, so a strip here would push the H1. App, checkout
// and pricing flows are not in this list.
export const INDEXABLE_CONTENT = /^\/(phrases|how-to-say|grammar|japanese|korean-words|learn|lyrics|korean-sentence-analyzer|japanese-sentence-analyzer)(\/|$)/;

export const isIndexableContentPath = (pathname) => INDEXABLE_CONTENT.test(pathname || '');

// Runs before first paint on pages that draw the strip on the server, so a
// learner who hid it today never sees it flash in and jump away.
export const HIDE_IF_DISMISSED_SCRIPT = `try{if(localStorage.getItem('${SALE_DISMISS_KEY}')===new Date().toDateString())document.documentElement.classList.add('hb-sale-hidden')}catch(e){}`;

const dismissedToday = () => {
    try { return localStorage.getItem(SALE_DISMISS_KEY) === new Date().toDateString(); } catch { return false; }
};

// The lifetime offer, cached for the tab so every page view isn't another
// request. Resolves to undefined when the request fails, so a strip drawn on
// the server stays up.
const loadLifetime = async (userId) => {
    try {
        const hit = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
        if (hit && hit.userId === (userId || null) && Date.now() - hit.at < CACHE_MS) return hit.lifetime;
    } catch {}
    const res = await fetch('/api/pricing/offer', { credentials: 'include' });
    if (!res.ok) return undefined;
    const data = await res.json();
    const lifetime = data?.lifetime || null;
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), userId: userId || null, lifetime })); } catch {}
    return lifetime;
};

// `initial` is the signed-out offer the page fetched on the server, so the
// strip is in the HTML. The countdown only starts after mount (`left` is
// null until then) so server and client markup match. `enabled: false` keeps
// a strip that another one is standing in for from showing or counting views.
export function useLifetimeSale({ initial = null, where, enabled = true } = {}) {
    const { user, loading } = useAuth();
    const pathname = usePathname() || '';
    const [lifetime, setLifetime] = useState(initial);
    const [hidden, setHidden] = useState(false);
    const [now, setNow] = useState(null);

    useEffect(() => {
        setHidden(dismissedToday());
        setNow(Date.now());
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (loading) return;
        let cancelled = false;
        loadLifetime(user?.userId).then((l) => { if (!cancelled && l !== undefined) setLifetime(l); }).catch(() => {});
        return () => { cancelled = true; };
    }, [loading, user?.userId]);

    const sale = lifetime?.sale || null;
    const left = sale?.endsAt && now ? countdownLabel(sale.endsAt, now) : null;
    // Before mount there's no clock yet, so the sale counts as running.
    const over = !!sale?.endsAt && now !== null && !left;
    // A failed payment comes first: only the "Update card" strip shows then
    // (components/PaymentFailedBanner), even after it's closed for the day.
    const show = enabled && !!sale && !lifetime.owned && !user?.lifetime && !user?.plusTrialEndsAt
        && !user?.paymentFailed
        && !over && !hidden && !HIDDEN_ON.test(pathname)
        && !isIndexableContentPath(pathname) && !isPrivatePath(pathname);

    useEffect(() => {
        if (show) track('sale_banner_view', where ? { where } : undefined);
    }, [show, where]);

    const dismiss = () => {
        try { localStorage.setItem(SALE_DISMISS_KEY, new Date().toDateString()); } catch {}
        setHidden(true);
        track('sale_banner_dismiss', where ? { where } : undefined);
    };

    const click = () => track('sale_banner_click', where ? { where } : undefined);

    return { show, sale, lifetime, left, dismiss, click };
}
