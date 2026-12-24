import { useEffect, useState } from 'react';
// Installing Hanbok as an app (a PWA, and later the Play Store app, which is
// the same site in a Trusted Web Activity).
//
// Chrome and Edge fire `beforeinstallprompt` when the site can be installed.
// It can fire before React mounts, so a tiny inline script in app/layout.jsx
// stashes it on window.__hanbokInstallPrompt; this module picks it up from
// there. iPhone Safari has no such event: people add the site with Share >
// Add to Home Screen, so we show those steps instead.

const VISITOR_KEY = 'hanbokVisitorId';
const listeners = new Set();
let deferred = null;

const notify = () => listeners.forEach((fn) => {
    try { fn(); } catch {}
});

if (typeof window !== 'undefined') {
    deferred = window.__hanbokInstallPrompt || null;
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferred = e;
        window.__hanbokInstallPrompt = e;
        notify();
    });
    window.addEventListener('appinstalled', () => {
        deferred = null;
        window.__hanbokInstallPrompt = null;
        try { localStorage.setItem('hanbokAppInstalled', String(Date.now())); } catch {}
        notify();
    });
}

export const onInstallChange = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
};

// Opened from the home screen icon, the installed desktop app, or the Play
// Store app.
export const isStandalone = () => {
    if (typeof window === 'undefined') return false;
    try {
        if (window.matchMedia('(display-mode: standalone)').matches) return true;
        if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
        if (window.matchMedia('(display-mode: minimal-ui)').matches) return true;
    } catch {}
    return window.navigator.standalone === true;
};

// The Play Store app opens /home?source=twa and Android reports it as the
// referrer. Remember it for the session so later pages know too. Only our own
// package counts: a link tapped in Gmail, Discord or Reddit also arrives with
// an android-app:// referrer, and those visitors are in Chrome, not our app.
const PLAY_APP_REFERRER = 'android-app://com.hanbokstudy.app';
export const isPlayStoreApp = () => {
    if (typeof window === 'undefined') return false;
    try {
        if (sessionStorage.getItem('hanbokShell') === 'twa') return true;
        const fromTwa = new URLSearchParams(window.location.search).get('source')?.startsWith('twa')
            || document.referrer === PLAY_APP_REFERRER || document.referrer.startsWith(`${PLAY_APP_REFERRER}/`);
        if (fromTwa) sessionStorage.setItem('hanbokShell', 'twa');
        return fromTwa;
    } catch {
        return false;
    }
};

const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent || '');

// iPhone and iPad (iPadOS reports itself as a Mac with touch).
export const isIOS = () => {
    const s = ua();
    if (/iPhone|iPad|iPod/.test(s)) return true;
    return /Macintosh/.test(s) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1;
};

export const isAndroid = () => /Android/.test(ua());

// Add to Home Screen works from Safari, and from other iOS browsers only on
// iOS 16.4+. Safari is the one we can name with confidence.
export const isIOSSafari = () => isIOS() && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua());

export const isMobile = () => isIOS() || isAndroid();

// 'prompt': we can open the browser's own install dialog.
// 'ios': show the Share > Add to Home Screen steps.
// 'installed': already running as the app.
// null: this browser can't install it (or already has it and didn't say).
export const installMode = () => {
    if (typeof window === 'undefined') return null;
    if (isStandalone()) return 'installed';
    if (deferred) return 'prompt';
    if (isIOS()) return 'ios';
    return null;
};

// Opens the browser's install dialog. Resolves to 'accepted', 'dismissed' or
// 'unavailable'.
export const promptInstall = async () => {
    const e = deferred;
    if (!e) return 'unavailable';
    deferred = null;
    window.__hanbokInstallPrompt = null;
    try {
        await e.prompt();
        const choice = await e.userChoice;
        notify();
        return choice?.outcome === 'accepted' ? 'accepted' : 'dismissed';
    } catch {
        notify();
        return 'unavailable';
    }
};

const visitorId = () => {
    try {
        let id = localStorage.getItem(VISITOR_KEY);
        if (!id) {
            id = crypto.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
            localStorage.setItem(VISITOR_KEY, id);
        }
        return id;
    } catch {
        return null;
    }
};

export const platformName = () => {
    if (isIOS()) return 'ios';
    if (isAndroid()) return 'android';
    return 'desktop';
};

// Saves an install event for the admin App tab (server/controllers/appInstall.js).
// Events: card_view, card_click, card_dismiss, prompt_accepted,
// prompt_dismissed, ios_steps, installed, launch.
export const logInstallEvent = (event, extra = {}) => {
    if (typeof window === 'undefined') return;
    try {
        const body = JSON.stringify({
            event,
            platform: platformName(),
            shell: isPlayStoreApp() ? 'twa' : isStandalone() ? 'pwa' : 'browser',
            visitorId: visitorId(),
            ...extra,
        });
        fetch('/api/app-install', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body,
            keepalive: true,
        }).catch(() => {});
    } catch {}
};

// React hook: true inside the Google Play app (Trusted Web Activity).
// False during server render and the first client render, so markup matches.
export const usePlayStoreApp = () => {
    const [playApp, setPlayApp] = useState(false);
    useEffect(() => { setPlayApp(isPlayStoreApp()); }, []);
    return playApp;
};
