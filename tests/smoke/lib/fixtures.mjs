import { test as base, expect } from '@playwright/test';
import { profileFor } from './profiles.mjs';

// Every page the smoke test opens is a real visit to the live site, so it must
// not show up in the numbers the project runs on:
// - Umami, Meta and Reddit scripts are blocked, and window.umami is a stub that
//   records events in window.__smoke.events (so checks can read them).
// - Google's sign-in script still loads: it's what is being checked. Its
//   prompt() is wrapped to count calls in window.__smoke.prompts.
const BLOCK = /^https?:\/\/(?:[^/]*\.)?(?:umami\.fukuin\.dev|connect\.facebook\.net|facebook\.com\/tr|redditstatic\.com|alb\.reddit\.com|googletagmanager\.com|google-analytics\.com)(?:[/:?]|$)/;

const instrument = () => {
    const smoke = { events: [], prompts: 0, gsiLoaded: false };
    window.__smoke = smoke;
    const stub = {
        track: (name, data) => { smoke.events.push([typeof name === 'string' ? name : 'pageview', data || null]); },
        identify: () => {},
    };
    try {
        Object.defineProperty(window, 'umami', { configurable: true, get: () => stub, set: () => {} });
    } catch { /* keep going without event capture */ }

    // A capture listener on document runs before the script element's own
    // 'load' listener (lib/googleIdentity.js resolves from that one), so
    // prompt() is wrapped before the app can call it.
    const wrap = () => {
        const id = window.google?.accounts?.id;
        if (!id || typeof id.prompt !== 'function' || id.prompt.__smoke) return;
        const original = id.prompt;
        const wrapped = function prompt(...args) {
            smoke.prompts += 1;
            return original.apply(this, args);
        };
        wrapped.__smoke = true;
        try { id.prompt = wrapped; } catch { /* frozen: the onetap_prompt event still counts */ }
    };
    document.addEventListener('load', (e) => {
        const el = e.target;
        if (el && el.tagName === 'SCRIPT' && String(el.src).includes('accounts.google.com/gsi/client')) {
            smoke.gsiLoaded = true;
            wrap();
        }
    }, true);
};

export const test = base.extend({
    profile: async ({}, use, testInfo) => {
        await use(profileFor(testInfo.project.name));
    },
    page: async ({ page }, use, testInfo) => {
        const gsi = [];
        const errors = [];
        await page.route(BLOCK, (route) => route.abort());
        await page.addInitScript(instrument);
        page.on('request', (req) => {
            if (req.url().includes('accounts.google.com/gsi/client')) gsi.push(req.url());
        });
        page.on('pageerror', (err) => errors.push(String(err?.message || err).slice(0, 300)));
        page.smoke = { gsiRequests: () => gsi.length, startedAt: Date.now() };
        await use(page);
        // Uncaught errors don't fail a check (third-party scripts throw too),
        // but they are listed in the report.
        if (!profileFor(testInfo.project.name)?.google && gsi.length) {
            testInfo.annotations.push({ type: 'note', description: "Google's sign-in script loaded although Google sign-in can't work here" });
        }
        if (errors.length) {
            testInfo.annotations.push({ type: 'page errors', description: [...new Set(errors)].slice(0, 5).join(' | ') });
        }
    },
});

export { expect };
