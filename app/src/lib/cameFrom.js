// Which part of the site someone was on just before this page, as its first
// path segment only ('/sentence', '/home', '/' for the front page). No ids.
import { viaSource } from './viaSource.js';

let previous = null;
let current = null;

const section = (path) => `/${String(path || '').split(/[/?#]/)[1] || ''}`;

// Called on every page change (ClientLayoutWrapper).
export const rememberPage = (path) => {
    const next = section(path);
    if (next === current) return;
    previous = current;
    current = next;
};

// Works whether the page's effects run before or after rememberPage. After a
// full load it reads the referrer: our own page, else google, email link, etc.
export const cameFrom = (path) => {
    const here = section(path);
    const before = current === here ? previous : current;
    if (before) return before;
    if (typeof window === 'undefined') return 'direct';
    const via = viaSource(window.location.search, document.referrer, window.location.hostname);
    if (via !== 'site') return via;
    const from = section(new URL(document.referrer).pathname);
    return from === here ? 'reload' : from;
};
