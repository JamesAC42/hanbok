import { onPrivatePage } from '@/lib/privatePages';
import { inAppKind } from '@/lib/inAppBrowser';
import { clearInviteCode, readInviteCode } from '@/lib/inviteCode';
// Thin wrapper around Umami custom events plus first-touch attribution capture.
// Every call is a no-op when Umami hasn't loaded (ad blockers, local dev).

const ATTRIBUTION_KEY = 'hanbokAttribution';
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

// Umami loads with `defer`, so events fired on first render (e.g. pricing_view)
// would be lost. Queue them until the tracker appears, for up to 15 seconds.
const pending = [];
let flushTimer = null;

const umamiReady = () => typeof window !== 'undefined' && window.umami?.track;

const flush = () => {
    if (umamiReady()) {
        while (pending.length) {
            const [method, args] = pending.shift();
            try { window.umami[method]?.(...args); } catch (e) { /* never break the app */ }
        }
    }
    if (!pending.length || Date.now() - pending[0][2] > 15000) {
        pending.length = 0;
        clearInterval(flushTimer);
        flushTimer = null;
    }
};

const send = (method, args) => {
    if (typeof window === 'undefined') return;
    try {
        if (umamiReady() && !pending.length) {
            window.umami[method]?.(...args);
            return;
        }
        pending.push([method, args, Date.now()]);
        if (!flushTimer) flushTimer = setInterval(flush, 500);
    } catch (e) {
        // Analytics must never break the app
    }
};

// Our events that Reddit Ads should count as conversions (see RedditPixel.jsx),
// so the ads dashboard can show cost per sign-up and per checkout by ad.
const REDDIT_EVENTS = { signup: 'SignUp', checkout_start: 'AddToCart', purchase: 'Purchase' };

const sendReddit = (event) => {
    const name = REDDIT_EVENTS[event];
    if (!name || typeof window === 'undefined' || typeof window.rdt !== 'function') return;
    try { window.rdt('track', name); } catch (e) { /* never break the app */ }
};

// Remembers the last search-page try (seo_try / landing_try) so the sign-up
// wall and sign-up events can say which page's try led there: signups per
// try source, which Umami can't join on its own.
const LAST_TRY_KEY = 'hanbokLastTry';
const LAST_TRY_MAX_AGE = 24 * 60 * 60 * 1000;
// song_quiz_save counts too: saving quiz words is a try of the flashcards.
const TRY_EVENTS = ['seo_try', 'landing_try', 'song_quiz_save'];
const FOLLOW_EVENTS = ['signup', 'signup_wall', 'checkout_start'];

const withTrySource = (event, data) => {
    if (typeof window === 'undefined') return data;
    try {
        if (TRY_EVENTS.includes(event) && data?.source) {
            localStorage.setItem(LAST_TRY_KEY, JSON.stringify({ source: String(data.source), at: Date.now() }));
            return data;
        }
        if (!FOLLOW_EVENTS.includes(event)) return data;
        const last = JSON.parse(localStorage.getItem(LAST_TRY_KEY) || 'null');
        if (!last?.source || Date.now() - last.at > LAST_TRY_MAX_AGE) return data;
        return { ...(data || {}), fromTry: last.source, tryMinutes: Math.round((Date.now() - last.at) / 60000) };
    } catch (e) {
        return data;
    }
};

// Sign-ups that came after the sign-up wall (Dec 20): the wall sets a mark,
// and signup / checkout_start within a day carry fromWall + wallMinutes.
const LAST_WALL_KEY = 'hanbok_last_wall';
const withWall = (event, data) => {
    if (typeof window === 'undefined') return data;
    try {
        if (event === 'signup_wall') {
            localStorage.setItem(LAST_WALL_KEY, String(Date.now()));
            return data;
        }
        if (event !== 'signup' && event !== 'checkout_start') return data;
        const at = Number(localStorage.getItem(LAST_WALL_KEY));
        if (!at || Date.now() - at > LAST_TRY_MAX_AGE) return data;
        return { ...(data || {}), fromWall: true, wallMinutes: Math.round((Date.now() - at) / 60000) };
    } catch (e) {
        return data;
    }
};

// Listen-first test side (lib/listenTest) on sign-up events, so sign-ups can
// be split by side.
const withListenTest = (event, data) => {
    const phraseTry = event === 'seo_try' && String(data?.source || '').startsWith('phrase_page');
    if (typeof window === 'undefined' || !(phraseTry || FOLLOW_EVENTS.includes(event))) return data;
    try {
        const lv = localStorage.getItem('hanbokListenTest');
        return lv ? { ...(data || {}), lv } : data;
    } catch (e) {
        return data;
    }
};

// Same idea for Meta ads (MetaPixel.jsx defines window.fbq once the pixel ID is set).
const META_EVENTS = { signup: 'CompleteRegistration', checkout_start: 'InitiateCheckout', purchase: 'Purchase' };

const sendMeta = (event, data) => {
    const name = META_EVENTS[event];
    if (!name || typeof window === 'undefined' || typeof window.fbq !== 'function') return;
    try {
        if (name === 'Purchase') {
            // A card trial charges $0 today: report it as StartTrial so Meta
            // never counts it as a sale. Real charges carry their amount.
            const value = Number(data?.value) || 0;
            const currency = data?.currency || 'USD';
            if (data?.trial) window.fbq('track', 'StartTrial', { currency, value: 0 });
            else window.fbq('track', name, { currency, value });
        } else window.fbq('track', name);
    } catch (e) { /* never break the app */ }
};

// Which ad (or other tagged link) first brought this visitor, on the sign-up
// wall, sign-up and checkout events: per-ad visit-to-sign-up in Umami. Meta
// only counts its own registrations, and the snapshot only counts finished
// sign-ups. First touch, from captureAttribution.
const withAdTags = (event, data) => {
    if (typeof window === 'undefined' || !FOLLOW_EVENTS.includes(event)) return data;
    try {
        const kind = inAppKind();
        if (kind) data = { ...(data || {}), inApp: kind };
        const a = JSON.parse(localStorage.getItem(ATTRIBUTION_KEY) || 'null');
        if (!a?.utm_source) return data;
        return {
            ...(data || {}),
            utmSource: String(a.utm_source).slice(0, 40),
            ...(a.utm_campaign && { utmCampaign: String(a.utm_campaign).slice(0, 60) }),
            ...(a.utm_content && { utmContent: String(a.utm_content).slice(0, 60) }),
        };
    } catch (e) {
        return data;
    }
};

// Sign-ups through a friend's invite link (lib/inviteCode). The code is used
// up by the sign-up, so a second account on this browser isn't invited too.
const INVITE_EVENTS = ['signup', 'signup_wall'];
const withInvite = (event, data) => {
    if (typeof window === 'undefined' || !INVITE_EVENTS.includes(event) || !readInviteCode()) return data;
    if (event === 'signup') clearInviteCode();
    return { ...(data || {}), invited: true };
};

// Daily extra breakdown split (lib/dailyBonus): the signed-in learner's half
// on the events read per half (limit popup, card trial offer, checkout).
const BONUS_EVENTS = ['limit_hit', 'checkout_start', 'card_trial_view'];
let bonusSide = null;
const withBonus = (event, data) => (
    bonusSide && BONUS_EVENTS.includes(event) ? { ...(data || {}), dailyBonus: bonusSide } : data
);

export const track = (event, data) => {
    // Ad pixels report the page URL, so they stay silent on pages whose URL
    // holds a token (see lib/privatePages.js).
    if (!onPrivatePage()) {
        sendReddit(event);
        sendMeta(event, data);
    }
    const props = withBonus(event, withInvite(event, withAdTags(event, withListenTest(event, withWall(event, withTrySource(event, data))))));
    send('track', props ? [event, props] : [event]);
};

// Tags the visitor's Umami session with their plan, so traffic can be split by
// signed-in and paying learners. Never sends names or emails.
const PLANS = ['Free', 'Basic', 'Plus'];
let identified = null;
export const identifyUser = (user) => {
    bonusSide = user?.dailyBonus === 'on' || user?.dailyBonus === 'off' ? user.dailyBonus : null;
    if (!user) return;
    const plan = PLANS[user.tier] || 'Free';
    if (identified === plan) return;
    identified = plan;
    send('identify', [{ plan, signedIn: true }]);
};

// Stores the first UTM/referrer we see so it can be attached to the account at signup.
// Someone opened a link from one of our emails. Every email link carries
// utm_source=email and utm_campaign=<email type> (server/services/lifecycleEmails.js
// withUtm), so this tells "nobody clicked" apart from "clicked, then left".
// Once per tab per email type, so a reload doesn't count twice.
export const trackEmailClick = () => {
    if (typeof window === 'undefined') return;
    try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('utm_source') !== 'email') return;
        const campaign = String(params.get('utm_campaign') || 'unknown').slice(0, 30);
        const key = `hanbokEmailClick:${campaign}`;
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, '1');
        const page = window.location.pathname.split('/')[1] || 'home';
        track('email_click', { campaign, page: page.slice(0, 30) });
    } catch (e) {
        // sessionStorage can be unavailable (private mode); best-effort
    }
};

export const captureAttribution = () => {
    if (typeof window === 'undefined') return;
    try {
        const params = new URLSearchParams(window.location.search);
        const stored = localStorage.getItem(ATTRIBUTION_KEY);
        if (stored) {
            // A creator's ?ref= link still counts for a visitor we've seen before,
            // as long as no other creator got there first.
            const ref = params.get('ref');
            const existing = JSON.parse(stored);
            if (ref && !existing.ref) {
                localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify({ ...existing, ref }));
            }
            return;
        }
        const attribution = {};
        UTM_KEYS.forEach((key) => {
            const value = params.get(key);
            if (value) attribution[key] = value;
        });
        if (params.get('ref')) attribution.ref = params.get('ref');
        const referrer = document.referrer;
        if (referrer && !referrer.startsWith(window.location.origin)) {
            attribution.referrer = referrer;
        }
        // An invite link is its own source, and its code stays out of the path:
        // it says who invited them (sent apart, as `friend`).
        const invited = window.location.pathname.startsWith('/invite/');
        if (invited && !attribution.utm_source) {
            attribution.utm_source = 'invite';
            attribution.utm_medium = 'referral';
        }
        attribution.landingPath = invited ? '/invite' : window.location.pathname;
        attribution.firstSeen = new Date().toISOString();
        localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(attribution));
    } catch (e) {
        // localStorage can be unavailable (private mode); attribution is best-effort
    }
};

const readAttribution = () => {
    if (typeof window === 'undefined') return null;
    try {
        const stored = localStorage.getItem(ATTRIBUTION_KEY);
        return stored ? JSON.parse(stored) : null;
    } catch (e) {
        return null;
    }
};

// What sign-up sends: the stored first touch, plus the friend whose invite link
// this visitor opened, if any.
export const getAttribution = () => {
    const attribution = readAttribution();
    const friend = typeof window === 'undefined' ? null : readInviteCode();
    return friend ? { ...(attribution || {}), friend } : attribution;
};

// Records the signup form's "How did you hear about us?" answer alongside the stored
// attribution, so it is sent with both email registration and Google sign-in.
export const setHeardFrom = (heardFrom) => {
    if (typeof window === 'undefined') return;
    try {
        const attribution = readAttribution() || {};
        if (heardFrom) attribution.heardFrom = heardFrom;
        else delete attribution.heardFrom;
        localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(attribution));
    } catch (e) {
        // best-effort, same as captureAttribution
    }
};
