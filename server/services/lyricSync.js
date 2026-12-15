// Line timings for song pages, so the lyrics can follow the song while it plays.
//
// LRCLIB (lrclib.net, the free lyrics database the auto-publisher already uses)
// has "synced" lyrics for most songs: every line with the second it starts.
// This finds the song's synced record, matches its lines to the page's lines
// (the page's lyrics may differ a little: cleaned, split or merged lines), and
// stores the start time of each page line on the song:
//
//   lyric.synced = { lines: [[lineNumber, seconds], ...], duration, lrclibId,
//                    matched: 0..1, offset: 0, source: 'lrclib', at: Date }
//
// lineNumber counts the page's non-blank lines from 1, the same numbers the
// analysis groups use. offset (seconds, set from the admin) shifts every line,
// for songs whose YouTube video starts earlier or later than the audio LRCLIB
// timed.
//
// Runs from the lyric scheduler: LYRIC_SYNC_BACKFILL=true times
// LYRIC_SYNC_PER_RUN songs (default 5) an hour, newest first. A song with no
// usable record is tried again after a week, at most 3 times.
const { getDb } = require('../database');
const { invalidateLyricsCache } = require('../utils/lyricsCache');

const LRCLIB = 'https://lrclib.net/api';
const USER_AGENT = 'Hanbok lyric pages (https://hanbokstudy.com)';
const MIN_MATCHED = 0.6;
const MAX_TRIES = 3;
const RETRY_MS = 7 * 24 * 60 * 60 * 1000;

const backfillEnabled = (env = process.env) => env.LYRIC_SYNC_BACKFILL === 'true';
const perRun = (env = process.env) => {
    const n = parseInt(env.LYRIC_SYNC_PER_RUN, 10);
    return Number.isNaN(n) || n < 0 ? 5 : Math.min(n, 50);
};

// ---------- pure helpers ----------

// "[01:02.34] text" lines; a line can carry several times ("[00:10.00][01:20.00] chorus").
// Tag lines ([ar:...], [length:...]) and lines with no words are dropped.
const parseLrc = (text) => {
    const out = [];
    for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
        const times = [];
        let rest = raw;
        let m;
        while ((m = rest.match(/^\s*\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/))) {
            times.push(Number(m[1]) * 60 + Number(m[2].replace(':', '.')));
            rest = rest.slice(m[0].length);
        }
        const words = rest.trim();
        if (!times.length || !words) continue;
        for (const t of times) out.push({ t: Math.round(t * 100) / 100, text: words });
    }
    return out.sort((a, b) => a.t - b.t);
};

const squash = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '');

// How alike two lines are, 0..1 (Dice coefficient on character pairs, after
// dropping spaces and punctuation). Equal lines are 1.
const similarity = (a, b) => {
    const x = squash(a);
    const y = squash(b);
    if (!x || !y) return 0;
    if (x === y) return 1;
    if (x.length < 2 || y.length < 2) return 0;
    const pairs = (s) => {
        const m = new Map();
        for (let i = 0; i < s.length - 1; i++) {
            const p = s.slice(i, i + 2);
            m.set(p, (m.get(p) || 0) + 1);
        }
        return m;
    };
    const px = pairs(x);
    const py = pairs(y);
    let both = 0;
    for (const [p, n] of px) both += Math.min(n, py.get(p) || 0);
    return (2 * both) / (x.length - 1 + y.length - 1);
};

// The page's non-blank lines, numbered from 1 like the analysis groups.
const pageLines = (lyricsText) => String(lyricsText || '').replace(/\r/g, '').split('\n')
    .map((l) => l.trim()).filter(Boolean);

// Matches page lines to timed lines in order (no crossing), keeping the pairs
// that are alike enough, so the total likeness is as high as it can be. A page
// line that is two timed lines joined, or half of one, still matches at a lower
// score. Returns { lines: [[lineNumber, t], ...], matched } where matched is the
// share of page lines that got a time.
const alignLines = (page, timed, minSim = 0.55) => {
    const n = page.length;
    const m = timed.length;
    if (!n || !m) return { lines: [], matched: 0 };
    // score[i][j]: best total for page[i..] and timed[j..]
    const score = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
    const sims = Array.from({ length: n }, (_, i) => timed.map((tl) => similarity(page[i], tl.text)));
    for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
            const s = sims[i][j];
            const take = s >= minSim ? s + score[i + 1][j + 1] : -1;
            score[i][j] = Math.max(take, score[i + 1][j], score[i][j + 1]);
        }
    }
    const lines = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
        const s = sims[i][j];
        if (s >= minSim && Math.abs(score[i][j] - (s + score[i + 1][j + 1])) < 1e-9) {
            lines.push([i + 1, timed[j].t]);
            i++; j++;
        } else if (score[i][j] === score[i + 1][j]) i++;
        else j++;
    }
    return { lines, matched: lines.length / n };
};

// The best synced record for a song: the one whose lines match the page best.
// The title must match too, unless nearly every line matches.
const pickSynced = (records, lyric, titleMatches = () => true) => {
    const page = pageLines(lyric.lyricsText);
    let best = null;
    for (const r of records || []) {
        if (!r || r.instrumental || !r.syncedLyrics) continue;
        const timed = parseLrc(r.syncedLyrics);
        if (timed.length < 4) continue;
        const { lines, matched } = alignLines(page, timed);
        const titleOk = titleMatches(r.trackName || r.name, lyric.title);
        if (matched < MIN_MATCHED || (!titleOk && matched < 0.85)) continue;
        if (!best || matched > best.matched) best = { lines, matched, duration: r.duration || null, lrclibId: r.id ?? null };
    }
    return best;
};

// ---------- LRCLIB ----------

const searchRecords = async (lyric, fetchImpl = fetch) => {
    const get = async (params) => {
        const res = await fetchImpl(`${LRCLIB}/search?${new URLSearchParams(params)}`, {
            headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
            signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) throw new Error(`LRCLIB ${res.status}`);
        return res.json();
    };
    const artist = String(lyric.artist || '').replace(/\(.*?\)/g, '').trim();
    const first = artist ? await get({ track_name: lyric.title, artist_name: artist }) : [];
    if ((first || []).some((r) => r && r.syncedLyrics)) return first;
    return [...(first || []), ...(await get({ q: `${artist} ${lyric.title}`.trim() }) || [])];
};

// Finds and stores one song's timings. Returns the stored synced object, or null.
const syncLyric = async (db, lyric, { search = searchRecords, now = new Date() } = {}) => {
    const { titleMatches } = require('./lyricAutoPublish');
    const best = pickSynced(await search(lyric), lyric, titleMatches);
    if (!best) {
        await db.collection('lyrics').updateOne({ _id: lyric._id }, { $inc: { syncTries: 1 }, $set: { syncCheckedAt: now } });
        console.log(`[lyric-sync] ${lyric.lyricId}: no synced lyrics that match`);
        return null;
    }
    const synced = {
        lines: best.lines,
        duration: best.duration,
        lrclibId: best.lrclibId,
        matched: Math.round(best.matched * 100) / 100,
        offset: lyric.synced?.offset || 0,
        source: 'lrclib',
        at: now,
    };
    await db.collection('lyrics').updateOne({ _id: lyric._id }, { $set: { synced, syncCheckedAt: now } });
    await invalidateLyricsCache(lyric.lyricId);
    console.log(`[lyric-sync] ${lyric.lyricId}: timed ${best.lines.length} lines (${Math.round(best.matched * 100)}% matched)`);
    return synced;
};

// Times the next few published songs that have no timings yet.
// Which songs to time first: ones with a video (only those can show the
// player), then the most viewed, then the newest.
const backfillOrder = (songs, views = {}) => songs.slice().sort((a, b) =>
    (b.youtubeUrl ? 1 : 0) - (a.youtubeUrl ? 1 : 0)
    || (views[b.lyricId] || 0) - (views[a.lyricId] || 0)
    || new Date(b.dateCreated || 0) - new Date(a.dateCreated || 0));

const backfillSync = async (db, limit, deps = {}) => {
    const now = deps.now || new Date();
    const candidates = await db.collection('lyrics')
        .find({
            published: true,
            synced: { $exists: false },
            syncTries: { $not: { $gte: MAX_TRIES } },
            $or: [{ syncCheckedAt: { $exists: false } }, { syncCheckedAt: { $lt: new Date(now.getTime() - RETRY_MS) } }],
        })
        .project({ _id: 1, lyricId: 1, youtubeUrl: 1, dateCreated: 1 })
        .toArray();
    if (!candidates.length) return { timed: 0, tried: 0 };
    const viewDocs = await db.collection('lyric_views')
        .find({ lyricId: { $in: candidates.map((c) => c.lyricId) } })
        .project({ lyricId: 1, viewCount: 1 })
        .toArray();
    const views = Object.fromEntries(viewDocs.map((v) => [v.lyricId, v.viewCount || 0]));
    const picked = backfillOrder(candidates, views).slice(0, limit).map((c) => c._id);
    const docs = await db.collection('lyrics')
        .find({ _id: { $in: picked } })
        .project({ _id: 1, lyricId: 1, title: 1, artist: 1, lyricsText: 1, synced: 1 })
        .toArray();
    const songs = picked.map((id) => docs.find((d) => String(d._id) === String(id))).filter(Boolean);
    let timed = 0;
    for (const lyric of songs) {
        try {
            if (await syncLyric(db, lyric, deps)) timed++;
        } catch (err) {
            console.log(`[lyric-sync] ${lyric.lyricId}: ${err.message}`);
            await db.collection('lyrics').updateOne({ _id: lyric._id }, { $inc: { syncTries: 1 }, $set: { syncCheckedAt: now } });
        }
    }
    if (songs.length) console.log(`[lyric-sync] timed ${timed}/${songs.length} songs`);
    return { timed, tried: songs.length };
};

// Admin: time one song now, or only change its offset.
const adminSync = async (lyricId, { offset } = {}, deps = {}) => {
    const db = deps.db || getDb();
    const lyric = await db.collection('lyrics').findOne({ lyricId });
    if (!lyric) return { ok: false, status: 404, message: 'Song not found' };
    if (offset !== undefined) {
        const value = Number(offset);
        if (!Number.isFinite(value) || Math.abs(value) > 120) return { ok: false, status: 400, message: 'offset must be a number of seconds between -120 and 120' };
        if (!lyric.synced) return { ok: false, status: 409, message: 'This song has no timings yet' };
        await db.collection('lyrics').updateOne({ _id: lyric._id }, { $set: { 'synced.offset': Math.round(value * 10) / 10 } });
        await invalidateLyricsCache(lyric.lyricId);
        return { ok: true, offset: Math.round(value * 10) / 10 };
    }
    const synced = await syncLyric(db, lyric, deps);
    return synced ? { ok: true, synced } : { ok: false, status: 404, message: 'LRCLIB has no synced lyrics that match this song' };
};

module.exports = {
    backfillSync,
    syncLyric,
    adminSync,
    backfillEnabled,
    perRun,
    // pure helpers, exported for tests
    parseLrc,
    similarity,
    pageLines,
    backfillOrder,
    alignLines,
    pickSynced,
};
