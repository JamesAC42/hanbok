const { test } = require('node:test');
const assert = require('node:assert/strict');
const lyricsCache = require('../utils/lyricsCache');
const SupportedLanguages = require('../supported_languages');

const fakeRedis = () => {
    const calls = { set: [], del: [], keys: 0 };
    return {
        calls,
        set: async (key, value, opts) => { calls.set.push({ key, opts }); },
        get: async () => null,
        del: async (keys) => { calls.del.push(keys); },
        keys: async () => { calls.keys += 1; return []; },
    };
};

test('song pages stay cached for 24 hours', async () => {
    const redis = fakeRedis();
    lyricsCache.setRedisClient(redis);
    await lyricsCache.cacheLyricsData('woodz-drowning', 'en', { title: 'Drowning' });
    assert.equal(redis.calls.set[0].key, 'lyrics:data:woodz-drowning:en');
    assert.equal(redis.calls.set[0].opts.EX, 24 * 60 * 60);
});

test('clearing a song deletes every language key without scanning the store', async () => {
    const redis = fakeRedis();
    lyricsCache.setRedisClient(redis);
    await lyricsCache.invalidateLyricsCache('woodz-drowning');
    assert.equal(redis.calls.keys, 0);
    assert.deepEqual(redis.calls.del[0], Object.keys(SupportedLanguages).map((l) => `lyrics:data:woodz-drowning:${l}`));

    await lyricsCache.invalidateLyricsCache('woodz-drowning', 'en');
    assert.deepEqual(redis.calls.del[1], ['lyrics:data:woodz-drowning:en']);

    await lyricsCache.invalidateLyricsCache(undefined);
    assert.equal(redis.calls.del.length, 2, 'no song, nothing to clear');
});

test('clearing by a MongoDB filter clears each matching song by its slug', async () => {
    const redis = fakeRedis();
    lyricsCache.setRedisClient(redis);
    let seenFilter;
    const db = { collection: () => ({ find: (filter) => { seenFilter = filter; return { toArray: async () => [{ lyricId: 'a' }, { lyricId: 'b' }] }; } }) };
    await lyricsCache.invalidateLyricsMatching(db, { _id: 'x' });
    assert.deepEqual(seenFilter, { _id: 'x' });
    assert.deepEqual(redis.calls.del.map((keys) => keys[0]), ['lyrics:data:a:ko', 'lyrics:data:b:ko']);

    const broken = { collection: () => ({ find: () => ({ toArray: async () => { throw new Error('db down'); } }) }) };
    await assert.doesNotReject(lyricsCache.invalidateLyricsMatching(broken, {}));
});

test('only supported languages are cached', () => {
    assert.equal(lyricsCache.isCachedLanguage('en'), true);
    assert.equal(lyricsCache.isCachedLanguage('zh-TW'), true);
    assert.equal(lyricsCache.isCachedLanguage('xx'), false);
    assert.equal(lyricsCache.isCachedLanguage(undefined), false);
    assert.equal(lyricsCache.isCachedLanguage('__proto__'), false);
});
