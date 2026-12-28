const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { ObjectId } = require('mongodb');

// One published song with an English analysis.
const songId = new ObjectId();
const analysisLookups = [];
const db = {
    collection: (name) => ({
        findOne: async (filter) => {
            if (name === 'lyrics') return { _id: songId, lyricId: 'woodz-drowning', title: 'Drowning', published: true };
            if (name === 'lyric_views') return { viewCount: 3 };
            if (name === 'lyrics_analysis') { analysisLookups.push(filter.language); return null; }
            return null;
        },
        countDocuments: async () => 0,
    }),
};
require.cache[path.resolve(__dirname, '../database.js')] = {
    id: 'database', filename: 'database', loaded: true,
    exports: { getDb: () => db },
};
const lyricsCache = require('../utils/lyricsCache');
const cachedKeys = [];
lyricsCache.setRedisClient({ get: async () => null, set: async (key) => { cachedKeys.push(key); } });
const { getPublishedLyric } = require('../controllers/lyrics/publicLyrics');

const fakeRes = () => {
    const res = { statusCode: 200, body: null };
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (body) => { res.body = body; return res; };
    return res;
};

test('an unsupported ?language= is read and cached as English, not as its own entry', async () => {
    const res = fakeRes();
    await getPublishedLyric({ params: { lyricId: 'woodz-drowning' }, query: { language: 'not-a-language' }, session: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(analysisLookups, ['en']);
    assert.deepEqual(cachedKeys, ['lyrics:data:woodz-drowning:en']);
});

test('a supported language is kept', async () => {
    const res = fakeRes();
    await getPublishedLyric({ params: { lyricId: 'woodz-drowning' }, query: { language: 'ja' }, session: {} }, res);
    assert.equal(analysisLookups.at(-1), 'ja');
    assert.equal(cachedKeys.at(-1), 'lyrics:data:woodz-drowning:ja');
});
