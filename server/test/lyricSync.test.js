const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { ObjectId } = require('mongodb');

// Stand-ins for the database and cache, as in lyricAutoPublish.test.js.
let data;
const updates = [];
const db = {
    collection: () => ({
        findOne: async (q) => data.find((d) => d.lyricId === q.lyricId) || null,
        updateOne: async (q, update) => {
            updates.push(update);
            const doc = data.find((d) => String(d._id) === String(q._id));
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
require.cache[path.resolve(__dirname, '../utils/lyricsCache.js')] = { id: 'lyricsCache', filename: 'lyricsCache', loaded: true, exports: { invalidateLyricsCache: async () => {} } };

const sync = require('../services/lyricSync');

const PAGE = '미치도록 사랑했던\n지겹도록 다투었던\n\n네가 먼저 떠나고\nOh I’m drowning\nIt’s raining all day\n여긴 온종일 비가 왔어';
const LRC = [
    '[ar: WOODZ]',
    '[00:12.30] 미치도록 사랑했던',
    '[00:15.80] 지겹도록 다투었던',
    '[00:19.05] 네가 먼저 떠나고',
    '[00:23.40] (Instrumental)',
    '[00:26.10] Oh, I\'m drowning',
    '[00:29.95] It\'s raining all day',
    '[00:33.20] 여긴 온종일 비가 왔어',
    '[00:40.00]',
].join('\n');

test('reads LRC lines, several times per line, and skips tags and empty lines', () => {
    const lines = sync.parseLrc('[ti: x]\n[00:01.50][00:30.00] 라라\n[01:02.345] 다음\n[00:05.00]   \n');
    assert.deepEqual(lines, [{ t: 1.5, text: '라라' }, { t: 30, text: '라라' }, { t: 62.35, text: '다음' }]);
    assert.deepEqual(sync.parseLrc('[00:12:50] colon ms'), [{ t: 12.5, text: 'colon ms' }]);
});

test('lines match despite punctuation and spacing', () => {
    assert.equal(sync.similarity('Oh I’m drowning', "Oh, I'm drowning"), 1);
    assert.equal(sync.similarity('네가 먼저 떠나고', '네가먼저 떠나고'), 1);
    assert.ok(sync.similarity('미치도록 사랑했던', '지겹도록 다투었던') < 0.55);
});

test('gives every page line the time of its line in the song', () => {
    const { lines, matched } = sync.alignLines(sync.pageLines(PAGE), sync.parseLrc(LRC));
    assert.deepEqual(lines, [[1, 12.3], [2, 15.8], [3, 19.05], [4, 26.1], [5, 29.95], [6, 33.2]]);
    assert.equal(matched, 1);
});

test('skips page lines the song does not have and keeps the order', () => {
    const page = sync.pageLines('미치도록 사랑했던\n이 줄은 없어요\n네가 먼저 떠나고');
    const { lines, matched } = sync.alignLines(page, sync.parseLrc(LRC));
    assert.deepEqual(lines, [[1, 12.3], [3, 19.05]]);
    assert.ok(Math.abs(matched - 2 / 3) < 1e-9);
});

test('picks the record that fits the page and refuses ones that do not', () => {
    const lyric = { title: 'Drowning', lyricsText: PAGE };
    const other = { id: 1, trackName: 'Drowning', syncedLyrics: '[00:01.00] a\n[00:02.00] b\n[00:03.00] c\n[00:04.00] d' };
    const good = { id: 2, trackName: 'Drowning', duration: 247, syncedLyrics: LRC };
    const best = sync.pickSynced([other, good, { id: 3, plainLyrics: 'x' }], lyric, (a, b) => a === b);
    assert.equal(best.lrclibId, 2);
    assert.equal(best.duration, 247);
    assert.equal(sync.pickSynced([other], lyric), null);
    // a record under another title needs nearly every line to match
    const renamed = { ...good, id: 4, trackName: '드라우닝' };
    assert.equal(sync.pickSynced([renamed], lyric, (a, b) => a === b).lrclibId, 4);
});

test('stores the timings on the song, or counts a miss', async () => {
    data = [{ _id: new ObjectId(), lyricId: 'woodz-drowning', title: 'Drowning', artist: 'WOODZ', lyricsText: PAGE }];
    const now = new Date('2026-12-15T12:00:00Z');
    const stored = await sync.syncLyric(db, data[0], { now, search: async () => [{ id: 9, trackName: 'Drowning', duration: 247, syncedLyrics: LRC }] });
    assert.equal(stored.lines.length, 6);
    assert.equal(data[0].synced.offset, 0);
    assert.equal(data[0].synced.lrclibId, 9);
    assert.equal(await sync.syncLyric(db, data[0], { now, search: async () => [] }), null);
    assert.equal(data[0].syncTries, 1);
});

test('admin can set an offset only on a timed song, within two minutes', async () => {
    data = [{ _id: new ObjectId(), lyricId: 'a', lyricsText: PAGE }, { _id: new ObjectId(), lyricId: 'b', lyricsText: PAGE, synced: { lines: [[1, 2]], offset: 0 } }];
    assert.equal((await sync.adminSync('a', { offset: 2 }, { db })).status, 409);
    assert.equal((await sync.adminSync('b', { offset: 500 }, { db })).status, 400);
    assert.deepEqual(await sync.adminSync('b', { offset: '2.54' }, { db }), { ok: true, offset: 2.5 });
    assert.equal(data[1].synced.offset, 2.5);
    assert.equal((await sync.adminSync('zzz', {}, { db })).status, 404);
});

test('flags', () => {
    assert.equal(sync.backfillEnabled({ LYRIC_SYNC_BACKFILL: 'true' }), true);
    assert.equal(sync.backfillEnabled({}), false);
    assert.equal(sync.perRun({}), 5);
    assert.equal(sync.perRun({ LYRIC_SYNC_PER_RUN: '500' }), 50);
});

test('times songs with a video first, then the most viewed, then the newest', () => {
    const songs = [
        { lyricId: 'new-no-video', dateCreated: '2026-12-15' },
        { lyricId: 'old-popular', youtubeUrl: 'a', dateCreated: '2025-05-11' },
        { lyricId: 'old-quiet', youtubeUrl: 'b', dateCreated: '2025-01-01' },
        { lyricId: 'newer-quiet', youtubeUrl: 'c', dateCreated: '2026-06-01' },
    ];
    const order = sync.backfillOrder(songs, { 'old-popular': 900, 'new-no-video': 5000 }).map((s) => s.lyricId);
    assert.deepEqual(order, ['old-popular', 'newer-quiet', 'old-quiet', 'new-no-video']);
});
