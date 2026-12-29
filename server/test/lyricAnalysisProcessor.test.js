const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { ObjectId } = require('mongodb');

const stub = (file, exports) => { const p = path.resolve(__dirname, file); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
let data;
let bad;
let calls;
const coll = (name) => ({
    findOne: async () => (name === 'users' ? { userId: 1 } : name === 'lyrics' ? data.lyric : null),
    findOneAndUpdate: async () => ({ seq: ++data.seq }),
    insertOne: async (doc) => { (data[name] = data[name] || []).push(doc); },
});
stub('../database.js', { getDb: () => ({ collection: coll }) });
stub('../utils/lyricsCache.js', { invalidateLyricsCache: async () => {} });
stub('../elevenlabs/generateSpeech.js', { generateSpeech: async () => ({ voice1: 'a', voice2: 'b' }) });
stub('../llm/generateResponse.js', async (prompt, model) => {
    if (model === 'geminiThinking') return { groups: Array.from({ length: 10 }, (_, i) => [i + 1]) };
    const n = Number(prompt.match(/줄 (\d+)$/)[1]);
    calls[n] = (calls[n] || 0) + 1;
    return bad(n, calls[n]) ? { isValid: false } : { isValid: true, analysis: { sentence: {} } };
});
const redis = require.resolve('redis');
require.cache[redis] = { id: redis, filename: redis, loaded: true, exports: { createClient: () => ({ on() {}, connect: async () => {}, set: async () => {}, expire: async () => {} }) } };
const { processLyricAnalysis } = require('../jobs/lyricAnalysisProcessor');

const run = (isBad) => {
    bad = isBad;
    calls = {};
    data = { seq: 0, lyric: { _id: new ObjectId(), lyricId: 'x', language: 'ko', lyricsText: Array.from({ length: 10 }, (_, i) => `줄 ${i + 1}`).join('\n') } };
    return processLyricAnalysis({ data: { lyricId: String(data.lyric._id), userId: 1, clientId: 'c' }, progress: async () => {} });
};
const groups = () => JSON.parse(data.lyrics_analysis[0].analysisData).length;

test('a line that fails once is asked again', async () => {
    await run((n, call) => n === 3 && call === 1);
    assert.equal(groups(), 10);
    assert.equal(calls[3], 2);
});

test('one line that never works is left out and the song still finishes', async () => {
    await run((n) => n === 3);
    assert.equal(groups(), 9);
});

test('a song with too many bad lines fails and says why', async () => {
    await assert.rejects(run((n) => n <= 3), /Too many lines can't be analyzed \(2 of 10\), for example "줄 2"/);
    assert.equal(data.lyrics_analysis, undefined);
});
