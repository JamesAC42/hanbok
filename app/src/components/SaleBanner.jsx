'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';
import { formatPrice, countdownLabel } from '@/lib/plans';
import styles from '@/styles/components/trialbanner.module.scss';

const DISMISS_KEY = 'hanbokSaleBannerHidden';
const CACHE_KEY = 'hanbokSaleOffer';
const CACHE_MS = 10 * 60 * 1000;
const HIDDEN_ON = /^\/(admin|pricing|success|login)(\/|$)/;
// The Reddit ad test lands on these pages until Dec 16, 2026; keep them as they were.
const AD_TEST_ENDS = Date.parse('2026-12-17T00:00:00Z');
const AD_TEST_PAGES = /^\/(korean-sentence-analyzer|japanese-sentence-analyzer|phrases\/yeobo)(\/|$)/;
// Indexable lesson, phrase, grammar, lyric and analyzer pages. The offer fetch
// resolves after first paint, so a strip here would push the H1. App, checkout
// and pricing flows are not in this list.
export const INDEXABLE_CONTENT = /^\/(phrases|how-to-say|grammar|japanese|korean-words|learn|lyrics|korean-sentence-analyzer|japanese-sentence-analyzer)(\/|$)/;

export const isIndexableContentPath = (pathname) => INDEXABLE_CONTENT.test(pathname || '');

const dismissedToday = () => {
    try { return localStorage.getItem(DISMISS_KEY) === new Date().toDateString(); } catch { return false; }
};

// The lifetime offer, cached for the tab so every page view isn't another request.
const loadLifetime = async (userId) => {
    try {
        const hit = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
        if (hit && hit.userId === (userId || null) && Date.now() - hit.at < CACHE_MS) return hit.lifetime;
    } catch {}
    const res = await fetch('/api/pricing/offer', { credentials: 'include' });
    const data = res.ok ? await res.json() : null;
    const lifetime = data?.lifetime || null;
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), userId: userId || null, lifetime })); } catch {}
    return lifetime;
};

// Strip across the top of every page while a lifetime sale runs (LIFETIME_SALE_COUPON_ID
// on the server), with a live countdown to the coupon's end date.
const SaleBanner = () => {
    const { user, loading } = useAuth();
    const pathname = usePathname() || '';
    const [lifetime, setLifetime] = useState(null);
    const [hidden, setHidden] = useState(true);
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        setHidden(dismissedToday());
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (loading) return;
        let cancelled = false;
        loadLifetime(user?.userId).then((l) => { if (!cancelled) setLifetime(l); }).catch(() => {});
        return () => { cancelled = true; };
    }, [loading, user?.userId]);

    const sale = lifetime?.sale;
    const left = sale?.endsAt ? countdownLabel(sale.endsAt, now) : '';
    const onAdTest = Date.now() < AD_TEST_ENDS && AD_TEST_PAGES.test(pathname);
    const show = !!sale && !lifetime.owned && !user?.lifetime && !user?.plusTrialEndsAt
        && (!sale.endsAt || !!left) && !hidden && !onAdTest && !HIDDEN_ON.test(pathname)
        && !isIndexableContentPath(pathname);

    useEffect(() => {
        if (show) track('sale_banner_view');
    }, [show]);

    if (!show) return null;

    const dismiss = () => {
        try { localStorage.setItem(DISMISS_KEY, new Date().toDateString()); } catch {}
        setHidden(true);
        track('sale_banner_dismiss');
    };

    return (
        <div className={`${styles.banner} ${styles.offer}`} role="status">
            <p className={styles.text}>
                {sale.name ? <span className={styles.wide}>{sale.name}: </span> : null}
                <strong>Lifetime Plus {formatPrice(sale.price)}</strong>, was {formatPrice(lifetime.amount)}.
                {left && <> Ends in <span className={styles.clock}>{left}</span></>}
            </p>
            <Link href="/pricing#lifetime" className={styles.cta} onClick={() => track('sale_banner_click')}>
                See the deal
            </Link>
            <button type="button" className={styles.close} onClick={dismiss} aria-label="Hide until tomorrow">×</button>
        </div>
    );
};

export default SaleBanner;
