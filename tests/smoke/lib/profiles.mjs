import { devices } from '@playwright/test';

// The browsers sign-up has to work in. Meta ads land people in Instagram's and
// Facebook's in-app browsers, where Google refuses to sign anyone in on iPhone
// (app/src/lib/inAppBrowser.js), so those get the email button only.
//
// google: a Google sign-up button and One Tap are expected.
// inApp:  an in-app browser, so the email button comes first.

const ANDROID_WEBVIEW = 'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240205.004; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36';
const IPHONE_WEBVIEW = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83';

// iPhone profiles run WebKit (closest to an iOS webview). Local runs without
// WebKit installed can set SMOKE_IPHONE_ENGINE=chromium.
const IPHONE_ENGINE = process.env.SMOKE_IPHONE_ENGINE || 'webkit';

export const PROFILES = [
    {
        name: 'desktop-chrome',
        label: 'Desktop Chrome',
        google: true,
        inApp: false,
        use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } },
    },
    {
        name: 'android-chrome',
        label: 'Android Chrome',
        google: true,
        inApp: false,
        use: { ...devices['Pixel 7'] },
    },
    {
        name: 'android-instagram',
        label: 'Instagram app, Android',
        google: true,
        inApp: true,
        use: {
            ...devices['Pixel 7'],
            userAgent: `${ANDROID_WEBVIEW} Instagram 361.0.0.35.82 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 7; panther; panther; en_US; 674675155)`,
        },
    },
    {
        name: 'android-facebook',
        label: 'Facebook app, Android',
        google: true,
        inApp: true,
        use: {
            ...devices['Pixel 7'],
            userAgent: `${ANDROID_WEBVIEW} [FB_IAB/FB4A;FBAV/492.0.0.43.109;]`,
        },
    },
    {
        name: 'iphone-instagram',
        label: 'Instagram app, iPhone',
        google: false,
        inApp: true,
        use: {
            ...devices['iPhone 14'],
            browserName: IPHONE_ENGINE,
            userAgent: `${IPHONE_WEBVIEW} Instagram 361.0.0.35.82 (iPhone15,2; iOS 18_1; en_US; en; scale=3.00; 1179x2556; 674675155)`,
        },
    },
    {
        name: 'iphone-facebook',
        label: 'Facebook app, iPhone',
        google: false,
        inApp: true,
        use: {
            ...devices['iPhone 14'],
            browserName: IPHONE_ENGINE,
            userAgent: `${IPHONE_WEBVIEW} [FBAN/FBIOS;FBAV/492.0.0.38.104;FBBV/680123456;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5]`,
        },
    },
];

export const profileFor = (projectName) => PROFILES.find((p) => p.name === projectName);
