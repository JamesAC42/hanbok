const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const express = require('express');

const lyrics = [
    {
        _id: 'a', lyricId: 'woodz-drowning', title: 'Drowning', artist: 'WOODZ',
        youtubeUrl: 'dQw4w9WgXcQ', language: 'ko', published: true,
        dateCreated: new Date('2024-03-01T00:00:00.000Z'),
        viewCount: 9, lyricsText: 'line one', comments: [{ body: 'hi' }],
    },
    {
        _id: 'b', lyricId: 'stray-kids-gods-menu', title: "God's Menu", artist: 'Stray Kids',
        youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', language: 'ko', published: true,
        dateCreated: new Date('2024-04-01T00:00:00.000Z'), lyricsText: 'secret',
    },
    {
        _id: 'c', lyricId: 'draft-song', title: 'Draft', artist: 'X', published: false,
        dateCreated: new Date('2024-05-01T00:00:00.000Z'), lyricsText: 'draft body',
    },
    {
        _id: 'd', lyricId: 'no-video', title: 'No Video', artist: 'DAY6',
        youtubeUrl: null, language: 'ko', published: true,
        dateCreated: new Date('2024-06-01T00:00:00.000Z'), viewCount: 3, lyricsText: 'body',
    },
];

const SITEMAP_PROJECTION = {
    _id: 0,
    lyricId: 1,
    dateCreated: 1,
    title: 1,
    artist: 1,
    youtubeUrl: 1,
    language: 1,
};

const db = {
    collection(name) {
        if (name !== 'lyrics') throw new Error(`unexpected collection ${name}`);
        return {
            find(query) {
                assert.deepEqual(query, { published: true });
                return {
                    project(projection) {
                        assert.deepEqual(projection, SITEMAP_PROJECTION);
                        return {
                            toArray: async () => lyrics
                                .filter((row) => row.published === true)
                                .map((row) => {
                                    const slim = {};
                                    for (const [key, include] of Object.entries(projection)) {
                                        if (!include || key === '_id') continue;
                                        if (row[key] !== undefined) slim[key] = row[key];
                                    }
                                    return slim;
                                }),
                        };
                    },
                };
            },
        };
    },
};

require.cache[path.resolve(__dirname, '../database.js')] = {
    id: 'database', filename: 'database', loaded: true,
    exports: { getDb: () => db },
};

const { getSitemapLyrics } = require('../controllers/lyrics/publicLyrics');

const call = async () => {
    let status = 200;
    let json;
    const res = {
        status(code) { status = code; return this; },
        json(value) { json = value; },
    };
    await getSitemapLyrics({}, res);
    return { status, json };
};

test('sitemap lyrics are published songs with the slim video fields', async () => {
    const { status, json } = await call();
    assert.equal(status, 200);
    assert.equal(json.success, true);
    assert.deepEqual(json.lyrics.map((row) => row.lyricId), ['woodz-drowning', 'stray-kids-gods-menu', 'no-video']);
    assert.equal(json.lyrics[0].title, 'Drowning');
    assert.equal(json.lyrics[0].artist, 'WOODZ');
    assert.equal(json.lyrics[0].youtubeUrl, 'dQw4w9WgXcQ');
    assert.equal(json.lyrics[0].language, 'ko');
    assert.equal(json.lyrics[1].youtubeUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(json.lyrics[2].youtubeUrl, null);
    const allowed = ['artist', 'dateCreated', 'language', 'lyricId', 'title', 'youtubeUrl'];
    for (const row of json.lyrics) {
        assert.deepEqual(Object.keys(row).sort(), allowed);
        assert.equal('viewCount' in row, false);
        assert.equal('lyricsText' in row, false);
        assert.equal('comments' in row, false);
        assert.equal('_id' in row, false);
    }
});

test('/api/lyrics/sitemap is registered before any /api/lyrics/:lyricId route', async () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../index.js'), 'utf8');
    const routes = [...src.matchAll(/app\.get\(\s*'(\/api\/lyrics[^']*)'/g)].map((match) => match[1]);
    const sitemapAt = routes.indexOf('/api/lyrics/sitemap');
    const paramAt = routes.findIndex((route) => /^\/api\/lyrics\/:lyricId(\/|$)/.test(route));
    assert.ok(sitemapAt >= 0, 'GET /api/lyrics/sitemap is not registered');
    assert.ok(paramAt >= 0, 'no /api/lyrics/:lyricId route found');
    assert.ok(sitemapAt < paramAt, `${routes[paramAt]} is registered before /api/lyrics/sitemap`);

    const app = express();
    for (const route of routes) {
        app.get(route, (req, res) => {
            res.type('text/plain').send(route);
        });
    }
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
        const port = server.address().port;
        const sitemap = await fetch(`http://127.0.0.1:${port}/api/lyrics/sitemap`);
        assert.equal(sitemap.status, 200);
        assert.equal(await sitemap.text(), '/api/lyrics/sitemap');
        const song = await fetch(`http://127.0.0.1:${port}/api/lyrics/woodz-drowning`);
        assert.equal(await song.text(), '/api/lyrics/:lyricId');
    } finally {
        await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    }
});
