const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const express = require('express');

const lyrics = [
    { _id: 'a', lyricId: 'woodz-drowning', title: 'Drowning', artist: 'WOODZ', published: true, dateCreated: new Date('2024-03-01T00:00:00.000Z'), viewCount: 9 },
    { _id: 'b', lyricId: 'stray-kids-gods-menu', title: "God's Menu", artist: 'Stray Kids', published: true, dateCreated: new Date('2024-04-01T00:00:00.000Z') },
    { _id: 'c', lyricId: 'draft-song', title: 'Draft', artist: 'X', published: false, dateCreated: new Date('2024-05-01T00:00:00.000Z') },
];

const db = {
    collection(name) {
        if (name !== 'lyrics') throw new Error(`unexpected collection ${name}`);
        return {
            find(query) {
                assert.deepEqual(query, { published: true });
                return {
                    project(projection) {
                        assert.deepEqual(projection, { _id: 0, lyricId: 1, dateCreated: 1 });
                        return {
                            toArray: async () => lyrics
                                .filter((row) => row.published === true)
                                .map((row) => ({ lyricId: row.lyricId, dateCreated: row.dateCreated })),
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

test('sitemap lyrics are published ids and dates only', async () => {
    const { status, json } = await call();
    assert.equal(status, 200);
    assert.equal(json.success, true);
    assert.deepEqual(json.lyrics.map((row) => row.lyricId), ['woodz-drowning', 'stray-kids-gods-menu']);
    for (const row of json.lyrics) {
        assert.deepEqual(Object.keys(row).sort(), ['dateCreated', 'lyricId']);
        assert.equal('viewCount' in row, false);
        assert.equal('title' in row, false);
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
