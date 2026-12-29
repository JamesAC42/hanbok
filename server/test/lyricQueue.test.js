const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');
const express = require('express');
const { ObjectId } = require('mongodb');

// In-memory stand-in for the collection calls the queue makes.
let data;
const get = (doc, key) => key.split('.').reduce((v, k) => (v == null ? v : v[k]), doc);
const OPS = {
    $in: (v, c) => c.includes(v),
    $nin: (v, c) => !c.includes(v),
    $ne: (v, c) => v !== c,
    $gte: (v, c) => v !== undefined && v >= c,
    $lt: (v, c) => v !== undefined && v < c,
    $exists: (v, c) => (v !== undefined) === c,
    $not: (v, c) => !test_(v, c),
};
const plain = (c) => c && typeof c === 'object' && !(c instanceof ObjectId) && !(c instanceof Date);
const test_ = (v, cond) => (plain(cond)
    ? Object.entries(cond).every(([op, c]) => { if (!OPS[op]) throw new Error(`stub: ${op}`); return OPS[op](v, c); })
    : String(v) === String(cond));
const matches = (doc, query) => Object.entries(query).every(([key, cond]) => (key === '$or'
    ? cond.some((q) => matches(doc, q))
    : test_(get(doc, key), cond)));
const apply = (doc, update) => {
    const at = (key, fn) => {
        const parts = key.split('.');
        let o = doc;
        while (parts.length > 1) { const p = parts.shift(); o[p] = o[p] || {}; o = o[p]; }
        o[parts[0]] = fn(o[parts[0]]);
    };
    for (const [k, v] of Object.entries(update.$set || {})) at(k, () => v);
    for (const [k, v] of Object.entries(update.$inc || {})) at(k, (old) => (old || 0) + v);
};
const cursor = (rows) => ({ project: () => cursor(rows), sort: () => cursor(rows), limit: (n) => cursor(rows.slice(0, n)), toArray: async () => rows.map((r) => ({ ...r })) });
const db = {
    collection: (name) => {
        const rows = () => (data[name] = data[name] || []);
        return {
            find: (q = {}) => cursor(rows().filter((d) => matches(d, q))),
            findOne: async (q) => rows().find((d) => matches(d, q)) || null,
            countDocuments: async (q) => rows().filter((d) => matches(d, q)).length,
            insertOne: async (doc) => { const _id = doc._id || new ObjectId(); rows().push({ ...doc, _id }); return { insertedId: _id }; },
            updateOne: async (q, u) => { const d = rows().find((x) => matches(x, q)); if (d) apply(d, u); return { matchedCount: d ? 1 : 0 }; },
            findOneAndUpdate: async (q, u) => { const d = rows().find((x) => matches(x, q)); if (d) apply(d, u); return d ? structuredClone(d) : null; },
        };
    },
};
const stub = (file, exports) => { const p = path.resolve(__dirname, file); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
stub('../database.js', { getDb: () => db });
stub('../lib/adminEmails.js', ['admin@example.com']);
stub('../utils/lyricsCache.js', { invalidateLyricsCache: async () => {} });

const ap = require('../services/lyricAutoPublish');
const ENV = { LYRIC_AUTOPUBLISH_ENABLED: 'true', LYRIC_QUEUE_PER_DAY: '3', LYRIC_AUTOPUBLISH_MIN_VOTES: '2' };
const LYRICS = Array.from({ length: 12 }, (_, i) => `여긴 온종일 비가 왔어 ${i}`).join('\n');
const suggestion = (suggestionId, songName, extra = {}) => ({ suggestionId, songName, artist: 'CORTIS', upvotes: 1, status: 'pending', dateCreated: new Date(), ...extra });
const analyze = async (lyric) => {
    const ids = [1, 2, 3];
    data.sentences = ids.map((sentenceId) => ({ sentenceId, text: 'x', analysis: { sentence: { original: '비가 왔어', translation: 'It rained' } } }));
    data.lyrics_analysis.push({ lyricId: String(lyric._id), language: 'en', analysisData: JSON.stringify(ids.map((sentenceId) => ({ sentenceId }))) });
};
const generate = async (prompt) => (prompt.includes('check song pages')
    ? { approve: true, issues: [], summary: 'ok' }
    : { meaning: 'A song about rain that keeps falling all day while someone waits at home. '.repeat(2), faq: [] });
const publisher = (over = {}) => (d, s, deps) => ap.publishSuggestion(d, s, {
    ...deps, analyze, generate,
    search: async (x) => ({ id: 1, trackName: x.songName, artistName: x.artist, plainLyrics: LYRICS }),
    ...over,
});

beforeEach(() => {
    data = {
        users: [{ userId: 1, email: 'admin@example.com' }],
        counters: [{ _id: 'suggestionId', seq: 40 }],
        lyrics: [{ _id: new ObjectId(), lyricId: 'cortis-redred', title: 'REDRED', artist: 'CORTIS', published: true }],
        lyric_suggestions: [], lyrics_analysis: [], sentences: [],
    };
});

test('queueSongs: one vote is enough, new songs need no suggestion, live songs are left alone', async () => {
    data.lyric_suggestions.push(suggestion(7, 'TNT'));
    const res = await ap.queueSongs(db, [
        { songName: 'tnt', artist: 'Cortis', youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ' },
        { songName: 'ACAI', artist: 'CORTIS' },
        { songName: 'redred', artist: 'cortis' },
        { songName: 'x' },
        { suggestionId: 999 },
    ]);
    assert.deepEqual(res.map((r) => r.status), ['queued', 'queued', 'already_live', 'invalid', 'not_found']);
    assert.equal(data.lyric_suggestions.length, 2);
    assert.equal(data.lyric_suggestions[0].youtubeUrl, 'https://youtu.be/dQw4w9WgXcQ');
    assert.equal(data.lyric_suggestions[1].suggestionId, 41);
    const done = await ap.drainQueue(db, ENV, publisher());
    assert.deepEqual(done.map((d) => d.lyricId), ['cortis-tnt', 'cortis-acai']);
    assert.ok(data.lyrics.every((l) => l.published));
});

test('the same new song twice in one call makes one suggestion', async () => {
    await ap.queueSongs(db, [{ songName: 'ACAI', artist: 'CORTIS' }, { songName: 'Acai', artist: 'cortis' }]);
    assert.equal(data.lyric_suggestions.length, 1);
});

test('songs nobody asked for are not touched by the queue', async () => {
    data.lyric_suggestions.push(suggestion(8, 'Wassup', { upvotes: 9 }));
    assert.deepEqual(await ap.drainQueue(db, ENV, publisher()), []);
});

test('the daily limit stops the queue and keeps the rest for later', async () => {
    await ap.queueSongs(db, ['One', 'Two', 'Three', 'Four'].map((songName) => ({ songName, artist: 'CORTIS' })));
    assert.equal((await ap.drainQueue(db, ENV, publisher())).length, 3);
    assert.equal((await ap.drainQueue(db, ENV, publisher())).length, 0);
    assert.equal((await ap.queueStatus(db)).filter((s) => s.status === 'queued').length, 1);
});

test('a draft left by a failed analysis is finished on the next try, not blocked', async () => {
    await ap.queueSongs(db, [{ songName: 'Blue Lips', artist: 'CORTIS' }]);
    const [first] = await ap.drainQueue(db, ENV, publisher({ analyze: async () => { throw new Error('Gemini down'); } }));
    assert.equal(first.status, 'failed');
    assert.match((await ap.queueStatus(db))[0].reason, /Gemini down/);
    await ap.queueSongs(db, [{ songName: 'Blue Lips', artist: 'CORTIS' }]);
    const [second] = await ap.drainQueue(db, ENV, publisher({ search: async () => { throw new Error('should not search again'); } }));
    assert.equal(second.status, 'published');
    assert.equal(data.lyrics.filter((l) => l.title === 'Blue Lips').length, 1);
});

test("a person's own draft still blocks, and a rejected song is not brought back", async () => {
    data.lyrics.push({ _id: new ObjectId(), lyricId: 'cortis-tnt', title: 'TNT', artist: 'CORTIS', published: false });
    await ap.queueSongs(db, [{ songName: 'TNT', artist: 'CORTIS' }]);
    const [r] = await ap.drainQueue(db, ENV, publisher());
    assert.match(r.reason, /draft already exists/);
    data.lyric_suggestions.push(suggestion(9, 'Wassup', { autoPublish: { status: 'rejected' } }));
    assert.equal((await ap.queueSongs(db, [{ suggestionId: 9 }]))[0].status, 'rejected');
});

test('a flagged song waits for review and its status says why', async () => {
    await ap.queueSongs(db, [{ songName: 'ACAI', artist: 'CORTIS' }]);
    const flag = async (p) => (p.includes('check song pages') ? { approve: false, issues: ['wrong song'], summary: '' } : generate(p));
    await ap.drainQueue(db, ENV, publisher({ generate: flag }));
    const [s] = await ap.queueStatus(db);
    assert.equal(s.status, 'in_review');
    assert.equal(s.reason, 'wrong song');
    assert.equal(data.lyrics.find((l) => l.lyricId === 'cortis-acai').published, false);
});

test('route: needs the token, a short list and auto-publish on', async () => {
    process.env.METRICS_TOKEN = 'secret';
    process.env.LYRIC_AUTOPUBLISH_ENABLED = 'true';
    const { requireMetricsToken } = require('../controllers/admin/snapshot');
    const app = express().use(express.json());
    app.post('/q', requireMetricsToken, require('../controllers/lyrics/lyricQueue').addToQueue);
    const server = http.createServer(app).listen(0);
    const post = (body, token = 'secret') => fetch(`http://127.0.0.1:${server.address().port}/q`, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body),
    });
    try {
        assert.equal((await post({}, 'wrong')).status, 401);
        assert.equal((await post({ songs: Array(21).fill({}) })).status, 400);
        const ok = await (await post({ songs: [{ songName: 'REDRED', artist: 'CORTIS' }] })).json();
        assert.equal(ok.results[0].status, 'already_live');
        assert.deepEqual(ok.queue, []);
        process.env.LYRIC_AUTOPUBLISH_ENABLED = 'false';
        assert.equal((await post({})).status, 409);
    } finally {
        server.close();
        delete process.env.LYRIC_AUTOPUBLISH_ENABLED;
    }
});
