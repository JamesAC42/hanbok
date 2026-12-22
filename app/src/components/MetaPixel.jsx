'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { isPrivatePath } from '@/lib/privatePages';
import { isPlayStoreApp } from '@/lib/pwa';

// Meta (Facebook/Instagram) ads pixel. Off until META_PIXEL_ID is set in
// server/config/flags.production.env; the ID comes from /api/tracking-config.
// Loads after the page is idle so it never slows the first paint, on every
// page, so ad landing pages, /analyze and /login all count. Sign-ups and
// checkouts are sent from lib/analytics.js track().
// Never on pages whose URL holds a token (password reset, email verify,
// creator stats): Meta receives the full URL with every event.
let configPromise = null;
const loadConfig = () => {
    if (!configPromise) {
        configPromise = fetch('/api/tracking-config')
            .then((r) => (r.ok ? r.json() : {}))
            .catch(() => ({}));
    }
    return configPromise;
};

const injectPixel = (id) => {
    /* eslint-disable */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    // No automatic PageViews on client-side navigation and no automatic
    // button/form events: we send PageView ourselves, only on safe pages.
    window.fbq.disablePushState = true;
    window.fbq('set', 'autoConfig', false, id);
    window.fbq('init', id);
};

export default function MetaPixel() {
    const pathname = usePathname() || '';
    const ready = useRef(false);

    useEffect(() => {
        // Never inside the Google Play app: its Data safety form says nothing
        // is shared with ad networks there.
        if (isPrivatePath(pathname) || isPlayStoreApp()) return undefined;
        let cancelled = false;
        const start = () => loadConfig().then(({ metaPixelId }) => {
            if (cancelled || !metaPixelId) return;
            if (!ready.current) { injectPixel(metaPixelId); ready.current = true; }
            window.fbq('track', 'PageView');
        });
        if (ready.current) { start(); return () => { cancelled = true; }; }
        const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1500));
        idle(start);
        return () => { cancelled = true; };
    }, [pathname]);

    return null;
}
