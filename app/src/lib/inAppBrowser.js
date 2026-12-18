import { useEffect, useState } from 'react';

// Instagram, Facebook, TikTok and other in-app browsers are embedded webviews.
// Google blocks its sign-in there ("disallowed_useragent"), so the Google
// button looks fine but fails. Ad visitors from Meta land in exactly these.
const IN_APP = /\b(FBAN|FBAV|FB_IAB|FBIOS|Instagram|Threads|Barcelona|Line\/|KAKAOTALK|musical_ly|BytedanceWebview|TikTok|Snapchat|Pinterest|Twitter|LinkedInApp)\b/i;

export const isInAppBrowser = () => {
    if (typeof navigator === 'undefined') return false;
    return IN_APP.test(navigator.userAgent || '');
};

// Client-side read after mount, so the server HTML and first render agree.
export const useInAppBrowser = () => {
    const [inApp, setInApp] = useState(false);
    useEffect(() => { setInApp(isInAppBrowser()); }, []);
    return inApp;
};
