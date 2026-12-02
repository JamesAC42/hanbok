'use client';
import { useEffect } from 'react';
import { track } from '@/lib/analytics';
import { isPlayStoreApp, isStandalone, logInstallEvent, platformName } from '@/lib/pwa';

// Registers the service worker (public/sw.js) and counts app use:
// - app_launch: a session opened from the installed app (home screen icon,
//   installed desktop app, or the Play Store app), once per session
// - app_installed: the browser says the app was just installed
// Both go to Umami and to the admin App tab.
export default function PwaSetup() {
    useEffect(() => {
        if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
        const register = () => navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
        if (document.readyState === 'complete') register();
        else window.addEventListener('load', register, { once: true });
    }, []);

    useEffect(() => {
        const shell = isPlayStoreApp() ? 'twa' : isStandalone() ? 'pwa' : null;
        if (shell) {
            let counted = false;
            try {
                counted = !!sessionStorage.getItem('hanbokAppLaunch');
                sessionStorage.setItem('hanbokAppLaunch', '1');
            } catch {}
            if (!counted) {
                track('app_launch', { shell, platform: platformName() });
                logInstallEvent('launch');
            }
        }
        const onInstalled = () => {
            track('app_installed', { platform: platformName() });
            logInstallEvent('installed');
        };
        window.addEventListener('appinstalled', onInstalled);
        return () => window.removeEventListener('appinstalled', onInstalled);
    }, []);

    return null;
}
