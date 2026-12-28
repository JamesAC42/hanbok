const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { isQuickRead, createRequestTimeout, QUICK_MS, LONG_MS } = require('../lib/requestTimeout');

const req = (method, path) => ({ method, path });

test('quick public reads get the short timeout', () => {
    for (const path of [
        '/api/stats', '/api/lyrics', '/api/lyrics/recent', '/api/lyrics/sitemap', '/api/lyrics/filters',
        '/api/lyrics/woodz-drowning', '/api/lyrics/woodz-drowning/comments', '/api/lyrics/woodz-drowning/comments/count',
        '/api/sentences/abc123',
    ]) {
        assert.equal(isQuickRead(req('GET', path)), true, path);
    }
    assert.equal(isQuickRead(req('HEAD', '/api/stats')), true);
    assert.equal(QUICK_MS, 30 * 1000);
});

test('long and private requests keep 5 minutes', () => {
    for (const [method, path] of [
        // streamed breakdowns, tutor, lyric analysis, photo reading, audio, exports, admin
        ['POST', '/api/submit'],
        ['POST', '/api/extended-text/submit'],
        ['POST', '/api/extended-text/t1/sentences/0/analysis'],
        ['POST', '/api/conversations/c1/messages/stream'],
        ['POST', '/api/tutor/try'],
        ['POST', '/api/compose/grade'],
        ['POST', '/api/speak/session/s1/recap'],
        ['POST', '/api/lyrics/admin/sync/abc'],
        ['GET', '/api/extended-text/progress/job1'],
        ['GET', '/api/lyrics/admin'],
        ['GET', '/api/lyrics/admin/generate-analysis/abc'],
        ['GET', '/api/lyrics/woodz-drowning/analysis'],
        ['GET', '/api/lyrics/woodz-drowning/fullAnalysis'],
        ['GET', '/api/lyrics/suggestions'],
        ['GET', '/api/lyrics/favorites'],
        ['GET', '/api/lyrics/lines'],
        ['GET', '/api/audio-url/123'],
        ['GET', '/api/word-audio'],
        ['GET', '/api/decks/1/export'],
        ['GET', '/api/admin/stats/overview'],
        ['GET', '/api/metrics/snapshot'],
        ['GET', '/api/sentences/abc123/karaoke'],
        ['POST', '/api/lyrics/woodz-drowning/view'],
        ['DELETE', '/api/sentences/abc123'],
    ]) {
        assert.equal(isQuickRead(req(method, path)), false, `${method} ${path}`);
    }
    assert.equal(LONG_MS, 5 * 60 * 1000);
});

// A tiny app with the timeouts scaled down: quick 150 ms, long 600 ms.
function startApp() {
    const app = express();
    app.use(createRequestTimeout({ quickMs: 150, longMs: 600 }));
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    app.get('/api/stats', async (req, res) => { await wait(400); if (!res.headersSent) res.json({ late: true }); });
    app.post('/api/submit', async (req, res) => { await wait(400); res.json({ done: true }); });
    app.get('/api/extended-text/progress/:id', async (req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        for (let i = 0; i < 8; i++) { res.write(`data: ${i}\n\n`); await wait(100); } // 800 ms total, never idle 600 ms
        res.end();
    });
    return new Promise((resolve) => { const server = app.listen(0, () => resolve(server)); });
}

test('a stalled quick read answers 503 with Retry-After; long requests and live streams are not cut off', async () => {
    const server = await startApp();
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
        const quick = await fetch(`${base}/api/stats`);
        assert.equal(quick.status, 503);
        assert.equal(quick.headers.get('retry-after'), '30');

        const slowPost = await fetch(`${base}/api/submit`, { method: 'POST' });
        assert.equal(slowPost.status, 200);
        assert.deepEqual(await slowPost.json(), { done: true });

        const stream = await fetch(`${base}/api/extended-text/progress/1`);
        assert.equal(stream.status, 200);
        assert.match(await stream.text(), /data: 7/);
    } finally {
        server.close();
    }
});
