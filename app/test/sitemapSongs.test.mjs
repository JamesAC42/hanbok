import test from 'node:test';
import assert from 'node:assert/strict';
import { apiInternalUrl } from '../src/lib/apiInternalUrl.js';
import { fetchSitemapSongs } from '../src/lib/sitemapSongs.js';

const withApiUrl = async (value, fn) => {
    const prev = process.env.API_INTERNAL_URL;
    if (value === undefined) delete process.env.API_INTERNAL_URL;
    else process.env.API_INTERNAL_URL = value;
    try {
        await fn();
    } finally {
        if (prev === undefined) delete process.env.API_INTERNAL_URL;
        else process.env.API_INTERNAL_URL = prev;
    }
};

test('API_INTERNAL_URL is read at call time for Compose and host PM2', async () => {
    await withApiUrl('http://api:5666', () => {
        assert.equal(apiInternalUrl(), 'http://api:5666');
    });
    await withApiUrl('http://127.0.0.1:5666', () => {
        assert.equal(apiInternalUrl(), 'http://127.0.0.1:5666');
    });
    await withApiUrl(undefined, () => {
        assert.equal(apiInternalUrl(), 'http://127.0.0.1:5666');
    });
});

test('fetchSitemapSongs throws unless the API returns a song list', async () => {
    const prev = globalThis.fetch;
    try {
        globalThis.fetch = async () => {
            throw new Error('connect ECONNREFUSED');
        };
        await assert.rejects(() => fetchSitemapSongs(), /ECONNREFUSED/);

        globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({ success: false }) });
        await assert.rejects(() => fetchSitemapSongs(), /500/);

        globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => null });
        await assert.rejects(() => fetchSitemapSongs(), /song list/);

        globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ success: false, lyrics: [] }) });
        await assert.rejects(() => fetchSitemapSongs(), /song list/);

        globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ success: true }) });
        await assert.rejects(() => fetchSitemapSongs(), /song list/);
    } finally {
        globalThis.fetch = prev;
    }
});

test('fetchSitemapSongs hits the slim endpoint and returns its lyrics', async () => {
    const prev = globalThis.fetch;
    const songs = [{ lyricId: 'woodz-drowning', dateCreated: '2024-01-01T00:00:00.000Z' }];
    globalThis.fetch = async (url, init) => {
        assert.match(String(url), /^http:\/\/api:5666\/api\/lyrics\/sitemap$/);
        assert.equal(init.cache, 'no-store');
        assert.equal(init.next, undefined);
        return { ok: true, status: 200, json: async () => ({ success: true, lyrics: songs }) };
    };
    try {
        await withApiUrl('http://api:5666', async () => {
            assert.deepEqual(await fetchSitemapSongs(), songs);
        });
    } finally {
        globalThis.fetch = prev;
    }
});
