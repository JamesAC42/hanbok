const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

// A database whose counts resolve when the test says so.
let counts;
let fail = null;
let release;
const gate = () => new Promise((resolve) => { release = resolve; });
let waitFor = Promise.resolve();
const db = {
    collection: (name) => ({
        estimatedDocumentCount: async () => {
            await waitFor;
            if (fail) throw fail;
            return counts[name];
        },
        countDocuments: async () => { throw new Error('site stats should not scan whole collections'); },
    }),
};
require.cache[path.resolve(__dirname, '../database.js')] = {
    id: 'database', filename: 'database', loaded: true,
    exports: { getDb: () => db },
};
const getSiteStats = require('../controllers/auth/getSiteStats');

const fakeRes = () => {
    const res = { headersSent: false, statusCode: 200, body: null };
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (body) => {
        if (res.headersSent) throw Object.assign(new Error('Cannot set headers after they are sent to the client'), { code: 'ERR_HTTP_HEADERS_SENT' });
        res.headersSent = true;
        res.body = body;
        return res;
    };
    return res;
};

test('site stats come from estimated counts', async () => {
    counts = { sentences: 120, words: 45, users: 7 };
    fail = null;
    waitFor = Promise.resolve();
    const res = fakeRes();
    await getSiteStats({}, res);
    assert.deepEqual(res.body, { success: true, stats: { totalSentences: 120, totalWords: 45, totalUsers: 7 } });
});

test('a slow database answering after the request timed out does not throw', async () => {
    counts = { sentences: 1, words: 1, users: 1 };
    fail = null;
    waitFor = gate();
    const res = fakeRes();
    const pending = getSiteStats({}, res);
    res.status(408).json('Request has timed out.'); // the 5-minute timeout answers first
    release();
    await assert.doesNotReject(pending);
    assert.equal(res.statusCode, 408);
});

test('a database error after the request timed out does not throw either', async () => {
    fail = new Error('connection reset');
    waitFor = gate();
    const res = fakeRes();
    const pending = getSiteStats({}, res);
    res.status(408).json('Request has timed out.');
    release();
    await assert.doesNotReject(pending);
    assert.equal(res.statusCode, 408);
});
