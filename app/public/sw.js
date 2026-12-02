// Hanbok service worker. Registered by components/pwa/PwaSetup.jsx.
//
// What it caches, and why it's careful:
// - /_next/static/*: build files with a hash in the name. They never change,
//   so they're served from the cache first. Old builds are dropped when a new
//   worker activates.
// - Fonts, icons, images and sound effects under /fonts, /icons, /images,
//   /sound_effects: served from the cache, refreshed in the background.
// - Pages: always from the network. If the network is down, a small offline
//   page. Pages are never stored, because they show account-specific content.
// - Never touched: anything under /api (accounts, payments, analysis), admin,
//   login and checkout pages, and every other site (Stripe, Google sign-in,
//   Umami, R2 audio). Those requests go straight to the network as if this
//   file didn't exist.
//
// Bump VERSION to throw away every cache on the next visit.

const VERSION = 'v1';
const STATIC_CACHE = `hanbok-static-${VERSION}`;
const ASSET_CACHE = `hanbok-assets-${VERSION}`;
const OFFLINE_CACHE = `hanbok-offline-${VERSION}`;
const OFFLINE_URL = '/offline.html';
const OFFLINE_FILES = [OFFLINE_URL, '/icons/icon-192.png', '/fonts/Lilita_One/LilitaOne-Regular.ttf'];
const ASSET_LIMIT = 150;

const NEVER = /^\/(api|admin|login|logout|success|verify|reset-password|forgot-password)(\/|$)/;
const ASSET = /^\/(fonts|icons|images|sound_effects)\/|^\/(favicon\.ico|hanbokicon\.png|apple-touch-icon\.png)$/;

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(OFFLINE_CACHE)
            .then((cache) => cache.addAll(OFFLINE_FILES))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    const keep = new Set([STATIC_CACHE, ASSET_CACHE, OFFLINE_CACHE]);
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k.startsWith('hanbok-') && !keep.has(k)).map((k) => caches.delete(k))))
            .then(() => self.clients.claim()),
    );
});

const trim = async (cacheName, max) => {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - max; i += 1) await cache.delete(keys[i]);
};

const cacheFirst = async (request) => {
    const cache = await caches.open(STATIC_CACHE);
    const hit = await cache.match(request);
    if (hit) return hit;
    const res = await fetch(request);
    if (res.ok && res.type === 'basic') cache.put(request, res.clone());
    return res;
};

const staleWhileRevalidate = async (request, event) => {
    const cache = await caches.open(ASSET_CACHE);
    const hit = await cache.match(request);
    const refresh = fetch(request).then((res) => {
        if (res.ok && res.type === 'basic') {
            cache.put(request, res.clone()).then(() => trim(ASSET_CACHE, ASSET_LIMIT));
        }
        return res;
    });
    if (hit) {
        event.waitUntil(refresh.catch(() => {}));
        return hit;
    }
    return refresh;
};

const networkWithOfflinePage = async (request) => {
    try {
        return await fetch(request);
    } catch (err) {
        const cache = await caches.open(OFFLINE_CACHE);
        return (await cache.match(OFFLINE_URL)) || Response.error();
    }
};

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (NEVER.test(url.pathname)) return;
    // Range requests (audio, video) go straight through.
    if (request.headers.has('range')) return;

    if (url.pathname.startsWith('/_next/static/')) {
        event.respondWith(cacheFirst(request));
        return;
    }
    if (ASSET.test(url.pathname)) {
        event.respondWith(staleWhileRevalidate(request, event));
        return;
    }
    if (request.mode === 'navigate') {
        event.respondWith(networkWithOfflinePage(request));
    }
    // Everything else (Next data and RSC requests, images through
    // /_next/image, sw.js itself) is left to the network.
});
