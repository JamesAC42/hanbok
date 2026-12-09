const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { ObjectId } = require('mongodb');

// In-memory stand-in for the few collection calls the pipeline makes.
let data;
const get = (doc, key) => key.split('.').reduce((v, k) => (v == null ? v : v[k]), doc);
const matches = (doc, query) => Object.entries(query).every(([key, cond]) => {
    const v = get(doc, key);
    if (cond && typeof cond === 'object' && !(cond instanceof ObjectId) && !(cond instanceof Date)) {
        if ('$in' in cond) return cond.$in.includes(v);
        if ('$exists' in cond) return (v !== undefined) === cond.$exists;
        if ('$gte' in cond) return v >= cond.$gte;
        if ('$not' in cond) return !(v >= cond.$not.$gte);
    }
    return String(v) === String(cond);
});
const cursor = (rows) => ({ project: () => cursor(rows), sort: () => cursor(rows), limit: (n) => cursor(rows.slice(0, n)), toArray: async () => rows });
const db = {
    collection: (name) => ({
        find: (q = {}) => cursor((data[name] || []).filter((d) => matches(d, q))),
        findOne: async (q) => (data[name] || []).find((d) => matches(d, q)) || null,
        insertOne: async (doc) => { const _id = new ObjectId(); data[name].push({ ...doc, _id }); return { insertedId: _id }; },
        updateOne: async (q, update) => {
            const doc = data[name].find((d) => matches(d, q));
            if (!doc) return { matchedCount: 0 };
            for (const [k, v] of Object.entries(update.$set || {})) {
                const parts = k.split('.');
                let o = doc;
                while (parts.length > 1) { const p = parts.shift(); o[p] = o[p] || {}; o = o[p]; }
                o[parts[0]] = v;
            }
            for (const [k, v] of Object.entries(update.$inc || {})) doc[k] = (doc[k] || 0) + v;
            return { matchedCount: 1 };
        },
    }),
};
require.cache[path.resolve(__dirname, '../database.js')] = { id: 'database', filename: 'database', loaded: true, exports: { getDb: () => db } };
require.cache[path.resolve(__dirname, '../lib/adminEmails.js')] = { id: 'adminEmails', filename: 'adminEmails', loaded: true, exports: ['admin@example.com'] };
require.cache[path.resolve(__dirname, '../utils/lyricsCache.js')] = { id: 'lyricsCache', filename: 'lyricsCache', loaded: true, exports: { invalidateLyricsCache: async () => {} } };

const ap = require('../services/lyricAutoPublish');

const KO = '미치도록 사랑했던\n지겹도록 다투었던\n\n\n네가 먼저 떠나고\nOh I’m drowning\nIt’s raining all day\n여긴 온종일 비가 왔어';
const JA = '夜に駆ける\n沈むように溶けてゆくように\nふたりだけの空が広がる夜に';

test('names compare loosely: case, spaces, aliases, version tags', () => {
    assert.ok(ap.artistMatches('stray kids', 'Stray Kids'));
    assert.ok(ap.artistMatches('Straykids', 'Stray Kids'));
    assert.ok(ap.artistMatches('SKZ', 'Stray Kids'));
    assert.ok(ap.artistMatches('jungkook bts', 'Jungkook'));
    assert.ok(!ap.artistMatches('TWICE', 'Stray Kids'));
    assert.ok(ap.titleMatches('ALL in (Korean ver)', 'ALL IN'));
    assert.ok(ap.titleMatches('Tamed-Dashed', 'Tamed Dashed'));
    assert.ok(!ap.titleMatches('Red Lights', 'Red'));
});

test('findExisting catches songs already in the library, including bad artist entries', () => {
    const lib = [
        { lyricId: 'back-door-back-door', title: 'Back Door', artist: 'Back Door', published: true },
        { lyricId: 'woodz-drowning', title: 'Drowning', artist: 'WOODZ', published: true },
    ];
    assert.equal(ap.findExisting({ songName: 'back door', artist: 'stray kids' }, lib).lyricId, 'back-door-back-door');
    assert.equal(ap.findExisting({ songName: 'drowning', artist: 'Woodz' }, lib).lyricId, 'woodz-drowning');
    assert.equal(ap.findExisting({ songName: 'Drowning', artist: 'Someone Else' }, lib), undefined);
});

test('detectLanguage needs real Hangul or kana, not romanization', () => {
    assert.equal(ap.detectLanguage(KO), 'ko');
    assert.equal(ap.detectLanguage(JA), 'ja');
    assert.equal(ap.detectLanguage('saranghae neol saranghae\nI love you baby'), null);
});

test('cleanLyrics drops section labels and extra blank lines', () => {
    assert.equal(ap.cleanLyrics('[Verse 1]\n  하나  \n\n\n\n둘\n[Chorus]\n셋\n\n'), '하나\n\n둘\n셋');
});

test('pickRecord takes a matching, native-script record and skips the rest', () => {
    const s = { songName: 'Drowning', artist: 'WOODZ' };
    const rec = ap.pickRecord([
        { trackName: 'Drowning', artistName: 'WOODZ', instrumental: true, plainLyrics: null },
        { trackName: 'Drowning', artistName: 'WOODZ', plainLyrics: 'michidorok saranghaetdeon jigyeopdorok datueotdeon nega meonjeo' },
        { trackName: 'Drowning', artistName: 'Other', plainLyrics: KO },
        { id: 7, trackName: 'Drowning', artistName: 'WOODZ', plainLyrics: KO },
    ], s);
    assert.equal(rec.id, 7);
    assert.equal(ap.pickRecord([], s), null);
});

test('small helpers', () => {
    assert.equal(ap.lyricIdFor('Stray Kids', 'Red Lights'), 'stray-kids-red-lights');
    assert.equal(ap.youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3'), 'dQw4w9WgXcQ');
    assert.equal(ap.youtubeId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(ap.youtubeId('https://evil.example/watch?x=1'), null);
    assert.equal(ap.displayName('夜に駆ける', 'Yoru ni Kakeru'), 'Yoru ni Kakeru');
    assert.equal(ap.displayName('Red Lights', 'red lights'), 'Red Lights');
    assert.equal(ap.perDay({}), 2);
    assert.equal(ap.perDay({ LYRIC_AUTOPUBLISH_PER_DAY: '50' }), 10);
    assert.equal(ap.isEnabled({ LYRIC_AUTOPUBLISH_ENABLED: 'true' }), true);
});

test('validAbout keeps clean notes and rejects hype or thin ones', () => {
    const meaning = 'The singer is stuck in a breakup that feels like rising water. '.repeat(3);
    const ok = ap.validAbout({ meaning, faq: [{ q: 'What does the title mean?', a: 'It means drowning — sinking.' }, { q: '', a: 'x' }] });
    assert.equal(ok.faq.length, 1);
    assert.ok(!ok.faq[0].a.includes('—'));
    assert.equal(ap.validAbout({ meaning: 'short' }), null);
    assert.equal(ap.validAbout({ meaning: meaning + ' A poignant song.', faq: [] }), null);
});

const reset = () => {
    data = {
        users: [{ userId: 1, email: 'admin@example.com' }],
        lyrics: [{ _id: new ObjectId(), lyricId: 'woodz-drowning', title: 'Drowning', artist: 'WOODZ', published: true }],
        lyric_suggestions: [],
        lyrics_analysis: [],
        sentences: [],
    };
};

const fakeAnalyze = async (lyric) => {
    data.sentences.push(
        { sentenceId: 1, text: 'a', analysis: { sentence: { original: '미치도록 사랑했던', translation: 'Loved madly' } } },
        { sentenceId: 2, text: 'b', analysis: { sentence: { original: '네가 먼저 떠나고', translation: 'You left first' } } },
        { sentenceId: 3, text: 'c', analysis: { sentence: { original: '여긴 온종일 비가 왔어', translation: 'It rained all day here' } } },
    );
    data.lyrics_analysis.push({ lyricId: lyric._id.toString(), language: 'en', analysisData: JSON.stringify([{ sentenceId: 1 }, { sentenceId: 2 }, { sentenceId: 3 }]) });
};
const fakeGenerate = async () => ({ meaning: 'A breakup song where sadness rises like water until the singer cannot breathe. '.repeat(2), faq: [{ q: 'What language is it in?', a: 'Korean with an English chorus.' }] });

test('publishSuggestion: finds lyrics, analyzes, writes about notes, publishes, completes the suggestion', async () => {
    reset();
    const suggestion = { suggestionId: 5, songName: 'red lights', artist: 'stray kids', upvotes: 9, status: 'pending' };
    data.lyric_suggestions.push(suggestion);
    const search = async () => ({ id: 42, trackName: 'Red Lights', artistName: 'Stray Kids', plainLyrics: KO });
    const res = await ap.publishSuggestion(db, suggestion, { search, analyze: fakeAnalyze, generate: fakeGenerate });
    assert.deepEqual(res, { status: 'published', lyricId: 'stray-kids-red-lights' });
    const song = data.lyrics.find((l) => l.lyricId === 'stray-kids-red-lights');
    assert.equal(song.published, true);
    assert.equal(song.language, 'ko');
    assert.equal(song.title, 'Red Lights');
    assert.equal(song.autoPublished.lrclibId, 42);
    assert.ok(song.about.meaning.length > 80);
    assert.equal(data.lyric_suggestions[0].status, 'completed');
    assert.equal(data.lyric_suggestions[0].lyricId, 'stray-kids-red-lights');
});

test('publishSuggestion: a song already in the library just completes the suggestion', async () => {
    reset();
    const suggestion = { suggestionId: 6, songName: 'Drowning', artist: 'woodz', upvotes: 3, status: 'pending' };
    data.lyric_suggestions.push(suggestion);
    const res = await ap.publishSuggestion(db, suggestion, { search: async () => { throw new Error('should not search'); } });
    assert.equal(res.status, 'duplicate');
    assert.equal(data.lyric_suggestions[0].status, 'completed');
    assert.equal(data.lyrics.length, 1);
});

test('publishSuggestion: no lyrics found or analysis failure marks it failed, never published', async () => {
    reset();
    const s1 = { suggestionId: 7, songName: 'Nothing', artist: 'Nobody', upvotes: 3, status: 'pending' };
    data.lyric_suggestions.push(s1);
    let res = await ap.publishSuggestion(db, s1, { search: async () => null });
    assert.equal(res.status, 'failed');
    assert.equal(data.lyric_suggestions[0].autoPublish.status, 'failed');

    const s2 = { suggestionId: 8, songName: 'Voices', artist: 'Stray Kids', upvotes: 3, status: 'pending' };
    data.lyric_suggestions.push(s2);
    res = await ap.publishSuggestion(db, s2, {
        search: async () => ({ trackName: 'Voices', artistName: 'Stray Kids', plainLyrics: KO }),
        analyze: async () => { throw new Error('Gemini down'); },
    });
    assert.equal(res.status, 'failed');
    const draft = data.lyrics.find((l) => l.lyricId === 'stray-kids-voices');
    assert.equal(draft.published, false);
    assert.equal(data.lyric_suggestions[1].status, 'pending');
});

test('backfillAbout writes notes for published songs that have none', async () => {
    reset();
    const song = data.lyrics[0];
    await fakeAnalyze(song);
    assert.equal(await ap.backfillAbout(db, 3, fakeGenerate), 1);
    assert.ok(song.about.meaning);
});
