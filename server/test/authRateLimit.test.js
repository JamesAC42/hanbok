const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { createAuthRateLimit } = require('../utils/authRateLimit');

// Minimal stand-in for the node-redis v4 calls the limiter makes.
const makeRedis = () => {
    const data = new Map();
    const ttls = new Map();
    return {
        data,
        incr: async (key) => { const v = (Number(data.get(key)) || 0) + 1; data.set(key, String(v)); return v; },
        expire: async (key, seconds) => { ttls.set(key, seconds); return true; },
        ttl: async (key) => ttls.get(key) ?? -1,
        get: async (key) => data.get(key) ?? null,
        del: async (key) => { data.delete(key); ttls.delete(key); return 1; },
    };
};

const makeReq = ({ xff, email, remote = '127.0.0.1' } = {}) => ({
    headers: xff ? { 'x-forwarded-for': xff } : {},
    socket: { remoteAddress: remote },
    body: email ? { email } : {},
});

// Runs the middleware, then (if it called next) "responds" with the given status.
const run = async (middleware, req, status = 200) => {
    const res = new EventEmitter();
    res.statusCode = 200;
    res.headers = {};
    res.set = (k, v) => { res.headers[k] = v; return res; };
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (body) => { res.body = body; res.emit('finish'); return res; };
    let calledNext = false;
    await middleware(req, res, () => { calledNext = true; });
    if (calledNext) {
        res.statusCode = status;
        res.emit('finish');
        await new Promise(r => setImmediate(r));
    }
    return { calledNext, res };
};

test('per-IP limit is skipped when no public IP is visible', async () => {
    const redis = makeRedis();
    const mw = createAuthRateLimit(() => redis, { name: 't', ip: { max: 1, windowSeconds: 60 } });
    const original = console.warn;
    console.warn = () => {};
    try {
        assert.equal((await run(mw, makeReq())).calledNext, true);
        assert.equal((await run(mw, makeReq())).calledNext, true);
    } finally {
        console.warn = original;
    }
});

test('per-IP limit blocks after max and keeps IPs separate', async () => {
    const redis = makeRedis();
    const mw = createAuthRateLimit(() => redis, { name: 't', ip: { max: 2, windowSeconds: 60 } });
    const a = makeReq({ xff: '203.0.113.1, 127.0.0.1' });
    assert.equal((await run(mw, a)).calledNext, true);
    assert.equal((await run(mw, a)).calledNext, true);
    const blocked = await run(mw, a);
    assert.equal(blocked.calledNext, false);
    assert.equal(blocked.res.statusCode, 429);
    assert.equal(blocked.res.headers['Retry-After'], '60');
    assert.equal((await run(mw, makeReq({ xff: '203.0.113.2, 127.0.0.1' }))).calledNext, true);
});

test('per-email limit is case insensitive', async () => {
    const redis = makeRedis();
    const mw = createAuthRateLimit(() => redis, { name: 't', email: { max: 1, windowSeconds: 60 } });
    assert.equal((await run(mw, makeReq({ email: 'A@x.com' }))).calledNext, true);
    assert.equal((await run(mw, makeReq({ email: ' a@X.com ' }))).res.statusCode, 429);
});

test('failed logins lock the account and a success clears the count', async () => {
    const redis = makeRedis();
    const mw = createAuthRateLimit(() => redis, { name: 't', failures: { max: 2, windowSeconds: 900 } });
    const req = () => makeReq({ email: 'u@x.com' });
    await run(mw, req(), 401);
    await run(mw, req(), 200);
    assert.equal(await redis.get('hanbok:ratelimit:t:fail:u@x.com'), null);
    await run(mw, req(), 401);
    await run(mw, req(), 401);
    const locked = await run(mw, req());
    assert.equal(locked.calledNext, false);
    assert.equal(locked.res.statusCode, 429);
    // Other accounts are unaffected.
    assert.equal((await run(mw, makeReq({ email: 'other@x.com' }))).calledNext, true);
});

test('fails open when redis errors', async () => {
    const broken = { incr: async () => { throw new Error('down'); } };
    const mw = createAuthRateLimit(() => broken, { name: 't', ip: { max: 1, windowSeconds: 60 } });
    const original = console.error;
    console.error = () => {};
    try {
        assert.equal((await run(mw, makeReq())).calledNext, true);
    } finally {
        console.error = original;
    }
});

test('behind Cloudflare, the per-IP limit counts visitors, not the Cloudflare server', async () => {
    const redis = makeRedis();
    const mw = createAuthRateLimit(() => redis, { name: 't', ip: { max: 1, windowSeconds: 60 } });
    const edge = '172.68.10.20';
    assert.equal((await run(mw, makeReq({ xff: `203.0.113.1, ${edge}` }))).calledNext, true);
    assert.equal((await run(mw, makeReq({ xff: `203.0.113.2, ${edge}` }))).calledNext, true);
    // The same visitor through a different Cloudflare server is still over the limit.
    const again = await run(mw, makeReq({ xff: '203.0.113.1, 162.158.3.4' }));
    assert.equal(again.calledNext, false);
    assert.equal(again.res.statusCode, 429);
});
