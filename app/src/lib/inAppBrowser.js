import { useEffect, useState } from 'react';

// Instagram, Facebook, TikTok and other in-app browsers are embedded webviews.
// Google blocks its sign-in in iPhone webviews ("disallowed_useragent"), so the
// Google button looks fine there but fails. Ad visitors from Meta land in these.
// On Android it seems to get through: Meta's best day (Dec 15) had 3 sign-ups,
// all from Android Facebook/Instagram, while most site sign-ups used Google.
// So Android in-app keeps Google next to email, and sign-up events carry
// `inApp` to show which path in-app visitors take.
const IN_APP = /\b(FBAN|FBAV|FB_IAB|FBIOS|Instagram|Threads|Barcelona|Line\/|KAKAOTALK|musical_ly|BytedanceWebview|TikTok|Snapchat|Pinterest|Twitter|LinkedInApp)\b/i;

export const isInAppBrowser = () => {
    if (typeof navigator === 'undefined') return false;
    return IN_APP.test(navigator.userAgent || '');
};

const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');

// In-app browser where Google sign-in is known to fail (iPhone webviews).
export const isGoogleBlocked = () => isInAppBrowser() && !isAndroid();

// e.g. 'android_facebook', 'ios_instagram'; null outside in-app browsers.
export const inAppKind = () => {
    if (!isInAppBrowser()) return null;
    const ua = navigator.userAgent || '';
    const app = /Instagram/i.test(ua) ? 'instagram'
        : /Threads|Barcelona/i.test(ua) ? 'threads'
        : /FBAN|FBAV|FB_IAB|FBIOS/i.test(ua) ? 'facebook'
        : /musical_ly|BytedanceWebview|TikTok/i.test(ua) ? 'tiktok'
        : 'other';
    return `${isAndroid() ? 'android' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : 'other'}_${app}`;
};

// Client-side read after mount, so the server HTML and first render agree.
export const useInAppBrowser = () => {
    const [inApp, setInApp] = useState(false);
    useEffect(() => { setInApp(isInAppBrowser()); }, []);
    return inApp;
};

export const useGoogleBlocked = () => {
    const [blocked, setBlocked] = useState(false);
    useEffect(() => { setBlocked(isGoogleBlocked()); }, []);
    return blocked;
};
