// Publishes the most-upvoted song suggestions on its own, so nobody has to
// paste lyrics and press "generate" by hand.
//
// OFF unless LYRIC_AUTOPUBLISH_ENABLED=true. Each hourly run, if fewer than
// LYRIC_AUTOPUBLISH_PER_DAY songs went live in the last 24 hours, it takes the
// top pending suggestion with at least LYRIC_AUTOPUBLISH_MIN_VOTES upvotes and:
//   1. skips it (marks it completed) if the song is already in the library,
//   2. finds the lyrics on LRCLIB (lrclib.net, a free open lyrics database),
//   3. checks they are really Korean or Japanese (not romanized only),
//   4. saves the song as a draft and runs the same line-by-line analysis the
//      admin "generate" button runs,
//   5. writes the "About this song" notes (meaning + a few FAQs),
//   6. puts the draft in the review queue. Nothing goes live unreviewed:
//      LYRIC_REVIEW_MODE=ai (default) has Gemini check the page and publishes
//      it only if the check passes; anything it flags waits for a person.
//      LYRIC_REVIEW_MODE=manual leaves every page for a person.
//      People review in the lyrics admin (Review queue), which publishes or
//      rejects through reviewLyric() below.
//   7. once published, marks the suggestion completed with the song's link.
// A suggestion that fails is tried once more on a later run, then left for a
// person (autoPublish.status = 'failed' with the reason).
//
// Songs can also be asked for by name, without votes: POST /api/metrics/lyric-queue
// (queueSongs below). Those run first, back to back, up to LYRIC_QUEUE_PER_DAY in
// 24 hours, and go through the same lyrics check and review as everything else.
//
// The same scheduler also writes the "About this song" notes for songs that
// were published before this existed, a few per run (LYRIC_ABOUT_BACKFILL).

// Loaded on first use so the scheduler (and tests) don't need model keys up front.
const generateResponse = (...args) => require('../llm/generateResponse')(...args);
const { invalidateLyricsCache } = require('../utils/lyricsCache');

const RUN_INTERVAL_MS = 60 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 3 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_WORK_MS = 2 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 2;
const MAX_LINES = 140;
const ABOUT_BACKFILL_PER_RUN = 3;
const LRCLIB = 'https://lrclib.net/api';
const USER_AGENT = 'Hanbok lyric pages (https://hanbokstudy.com)';

const isEnabled = (env = process.env) => env.LYRIC_AUTOPUBLISH_ENABLED === 'true';
const backfillEnabled = (env = process.env) => env.LYRIC_ABOUT_BACKFILL === 'true';

const intFlag = (value, fallback, max) => {
    const n = parseInt(value, 10);
    if (Number.isNaN(n) || n < 0) return fallback;
    return Math.min(n, max);
};
const perDay = (env = process.env) => intFlag(env.LYRIC_AUTOPUBLISH_PER_DAY, 2, 10);
const minVotes = (env = process.env) => intFlag(env.LYRIC_AUTOPUBLISH_MIN_VOTES, 2, 1000);
const queuePerDay = (env = process.env) => intFlag(env.LYRIC_QUEUE_PER_DAY, 10, 30);
const reviewMode = (env = process.env) => (env.LYRIC_REVIEW_MODE === 'manual' ? 'manual' : 'ai');

// ---------- matching (pure) ----------

// "Stray Kids" / "straykids" / "SKZ " all compare as "straykids"; "(Korean ver.)",
// "feat. X" and punctuation are dropped from titles.
const ARTIST_ALIASES = { skz: 'straykids', bangtan: 'bts', bangtanboys: 'bts', tomorrowxtogether: 'txt' };
const squash = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '');
const normArtist = (s) => {
    const a = squash(String(s || '').replace(/\(.*?\)/g, ''));
    return ARTIST_ALIASES[a] || a;
};
const normTitle = (s) => squash(String(s || '')
    .replace(/\((?:[^)]*\b(?:ver|version|feat|ft|prod)\b[^)]*)\)/gi, '')
    .replace(/\[(?:[^\]]*)\]/g, '')
    .replace(/\s(?:feat|ft)\.?\s.*$/i, ''));

// One artist name contains the other ("jungkook bts" vs "Jung Kook"), or they match.
const artistMatches = (a, b) => {
    const x = normArtist(a);
    const y = normArtist(b);
    if (!x || !y) return false;
    return x === y || x.includes(y) || y.includes(x);
};
const titleMatches = (a, b) => {
    const x = normTitle(a);
    const y = normTitle(b);
    return !!x && x === y;
};

// The library song this suggestion already is, if any. Titles must match; the
// artist must match too unless the library entry has a bad or missing artist.
const findExisting = (suggestion, lyrics) => lyrics.find((l) =>
    titleMatches(l.title, suggestion.songName) &&
    (artistMatches(l.artist, suggestion.artist) || !l.artist || normArtist(l.artist) === normTitle(l.title)));

const HANGUL = /[가-힣ㄱ-ㆎ]/g;
const KANA = /[぀-ゟ゠-ヿ]/g;
const KANJI = /[一-鿿]/g;
const LETTER = /\p{L}/gu;
const count = (text, re) => (text.match(re) || []).length;

// 'ko' or 'ja' when enough of the lyrics are in that script, otherwise null
// (romanized-only or English lyrics can't be studied line by line).
const detectLanguage = (text) => {
    const letters = count(text, LETTER);
    if (!letters) return null;
    const hangul = count(text, HANGUL);
    const kana = count(text, KANA);
    const kanji = count(text, KANJI);
    if (hangul / letters >= 0.1 && hangul >= kana) return 'ko';
    if ((kana + kanji) / letters >= 0.1 && kana > 0) return 'ja';
    return null;
};

// Trim lines, drop bracketed section labels like [Chorus], keep single blank
// lines between verses.
const cleanLyrics = (text) => {
    const lines = String(text || '').replace(/\r/g, '').split('\n')
        .map((l) => l.trim())
        .filter((l) => !/^\[[^\]]*\]$/.test(l) && !/^\([^)]*\)$/.test(l));
    const out = [];
    for (const line of lines) {
        if (!line && (!out.length || !out[out.length - 1])) continue;
        out.push(line);
    }
    while (out.length && !out[out.length - 1]) out.pop();
    return out.join('\n');
};

// Best LRCLIB record for a suggestion: has plain lyrics, not instrumental, title
// and artist match, lyrics in Korean or Japanese. Among equals, the lyrics most
// records agree on win (catches one-off bad uploads).
const pickRecord = (records, suggestion) => {
    const usable = (records || []).filter((r) =>
        r && !r.instrumental && r.plainLyrics && r.plainLyrics.trim().length > 40 &&
        titleMatches(r.trackName || r.name, suggestion.songName) &&
        artistMatches(r.artistName, suggestion.artist) &&
        detectLanguage(r.plainLyrics));
    if (!usable.length) return null;
    const votes = new Map();
    for (const r of usable) {
        const key = squash(r.plainLyrics).slice(0, 400);
        votes.set(key, (votes.get(key) || 0) + 1);
    }
    return usable
        .map((r, i) => ({ r, i, v: votes.get(squash(r.plainLyrics).slice(0, 400)) }))
        .sort((a, b) => (b.v - a.v) || (a.i - b.i))[0].r;
};

// Song pages embed youtube.com/embed/<id>, so the library stores the video id
// (the admin form does the same). Suggestions carry whatever link people pasted.
const YOUTUBE_ID = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i;
const youtubeId = (url) => {
    if (typeof url !== 'string') return null;
    const m = url.trim().match(YOUTUBE_ID);
    return m ? m[1] : null;
};

// Same rule as adminLyrics.generateLyricId.
const lyricIdFor = (artist, title) => {
    const part = (s) => String(s || '').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    return `${part(artist || 'unknown')}-${part(title)}`.replace(/-+/g, '-').replace(/^-|-$/g, '');
};

// A Latin title for the URL and the heading when LRCLIB has the title in
// Hangul or kana only: fall back to what the suggester typed.
const hasLatin = (s) => /[a-z0-9]/i.test(String(s || ''));
const displayName = (lrclibName, typed) => {
    const name = String(lrclibName || '').trim();
    if (name && hasLatin(name)) return name;
    return String(typed || name).trim();
};

// ---------- About this song ----------

const LANGUAGE_NAMES = { ko: 'Korean', ja: 'Japanese' };

// Lines of the song with no Korean/Japanese in them (English hooks etc.), so
// the notes can say the song mixes languages.
const otherLanguageLines = (lyric) => [...new Set(String(lyric.lyricsText || '').split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/[\uAC00-\uD7A3\u3040-\u30FF\u4E00-\u9FFF]/.test(l)))];

const aboutPrompt = (lyric, lines) => {
    const lang = LANGUAGE_NAMES[lyric.language] || lyric.language;
    const other = otherLanguageLines(lyric);
    return `You write short study notes for a language learning site.
Song: "${lyric.title}"${lyric.artist ? ` by ${lyric.artist}` : ''} (${lang}).
Here are the song's ${lang} lines with English translations:
${lines.slice(0, 80).join('\n')}
${other.length ? `\nThe song also has ${other.length} distinct lines that are not in ${lang} (mostly English), for example: ${other.slice(0, 3).map((l) => `"${l}"`).join(', ')}.\n` : ''}
Write JSON only, in this shape:
{"meaning": "...", "faq": [{"q": "...", "a": "..."}]}

Rules:
- "meaning": 2 or 3 short paragraphs separated by \\n\\n, 90-150 words total. What the song is about and how the lyrics say it. Point out one or two ${lang} words or phrases a learner would find interesting and why; write them in ${lang} script with the romanization in brackets. Do not quote more than 6 words of the lyrics in a row. Don't start with the song title.
- "faq": exactly 3 items a searcher would ask, such as what the title means, what a key repeated phrase means, and what language or mix of languages the song uses. Each answer 1-3 sentences.
- Call the narrator "the singer" and use they/them; don't guess anyone's gender.
- Only say things the lyrics support. No release dates, chart facts, album names or band history.
- Plain, friendly English, like a tutor talking. Short sentences. No em dashes. Avoid these words: captivating, poignant, masterpiece, delve, journey, tapestry, resonate, mirror, mirroring, evoke, underscore, testament, vivid. No "not just X but Y".`;
};

const translatedLines = (groups) => groups
    .map((g) => {
        const s = g.sentence || {};
        const original = s.analysis?.sentence?.original || g.text || s.text;
        const translation = s.analysis?.sentence?.translation;
        return original && translation ? `${original} = ${translation}` : null;
    })
    .filter(Boolean);

const BANNED = /\u2014|captivat|poignant|masterpiece|delve|tapestry|resonat|testament|vivid|mirroring|evocative/i;
const validAbout = (about) => {
    if (!about || typeof about.meaning !== 'string' || about.meaning.trim().length < 80) return null;
    const faq = (Array.isArray(about.faq) ? about.faq : [])
        .filter((f) => f && typeof f.q === 'string' && typeof f.a === 'string' && f.q.trim() && f.a.trim())
        .slice(0, 4)
        .map((f) => ({ q: f.q.trim(), a: f.a.trim().replace(/—/g, ', ') }));
    const meaning = about.meaning.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).join('\n\n').replace(/—/g, ', ');
    if (BANNED.test(meaning)) return null;
    return { meaning, faq, dateGenerated: new Date() };
};

// ---------- DB layer ----------

const getDb = () => require('../database').getDb();

const loadGroups = async (db, lyric) => {
    const analysis = await db.collection('lyrics_analysis').findOne({ lyricId: lyric._id.toString(), language: 'en' });
    if (!analysis) return [];
    const data = JSON.parse(analysis.analysisData || '[]');
    const sentences = await db.collection('sentences')
        .find({ sentenceId: { $in: data.map((d) => d.sentenceId) } })
        .project({ sentenceId: 1, text: 1, 'analysis.sentence': 1 })
        .toArray();
    const byId = new Map(sentences.map((s) => [s.sentenceId, s]));
    return data.map((d) => ({ ...d, sentence: byId.get(d.sentenceId) || null }));
};

const writeAbout = async (db, lyric, generate = generateResponse) => {
    const lines = translatedLines(await loadGroups(db, lyric));
    if (lines.length < 3) return null;
    // One retry when the notes come back thin or with words we don't allow.
    let about = null;
    for (let i = 0; i < 2 && !about; i++) about = validAbout(await generate(aboutPrompt(lyric, lines), 'gemini'));
    if (!about) return null;
    await db.collection('lyrics').updateOne({ _id: lyric._id }, { $set: { about } });
    await invalidateLyricsCache(lyric.lyricId);
    return about;
};

const searchLrclib = async (suggestion, fetchImpl = fetch) => {
    const get = async (params) => {
        const res = await fetchImpl(`${LRCLIB}/search?${new URLSearchParams(params)}`, {
            headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
            signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) throw new Error(`LRCLIB ${res.status}`);
        return res.json();
    };
    const first = await get({ track_name: suggestion.songName.trim(), artist_name: suggestion.artist.trim() });
    const hit = pickRecord(first, suggestion);
    if (hit) return hit;
    return pickRecord(await get({ q: `${suggestion.artist} ${suggestion.songName}` }), suggestion);
};

// Songs the pipeline made in the last 24h, live or still in review. Requested
// songs have their own limit, so they don't use up the voted ones' places.
const madeInLastDay = (db, now, requested = false) => db.collection('lyrics').countDocuments({
    'autoPublished.createdAt': { $gte: new Date(now.getTime() - DAY_MS) },
    'autoPublished.requested': requested ? true : { $ne: true },
});

// Claims the next suggestion so two runs never work on the same one.
const claimNext = async (db, env, now, requested = false) => {
    const result = await db.collection('lyric_suggestions').findOneAndUpdate(
        {
            status: { $in: ['pending', 'approved'] },
            ...(requested ? { 'autoPublish.requested': true } : { upvotes: { $gte: minVotes(env) } }),
            'autoPublish.attempts': { $not: { $gte: MAX_ATTEMPTS } },
            $or: [
                { 'autoPublish.status': { $nin: ['working', 'failed', 'duplicate', 'published', 'in_review', 'rejected'] } },
                { 'autoPublish.status': 'working', 'autoPublish.startedAt': { $lt: new Date(now.getTime() - STALE_WORK_MS) } },
                { 'autoPublish.status': 'failed', 'autoPublish.attempts': { $lt: MAX_ATTEMPTS }, 'autoPublish.lastTriedAt': { $lt: new Date(now.getTime() - DAY_MS) } },
            ],
        },
        { $set: { 'autoPublish.status': 'working', 'autoPublish.startedAt': now, 'autoPublish.lastTriedAt': now }, $inc: { 'autoPublish.attempts': 1 } },
        { sort: { status: 1, upvotes: -1, dateCreated: 1 }, returnDocument: 'after' }
    );
    return result && result.value !== undefined ? result.value : result;
};

const markSuggestion = (db, suggestion, fields) => db.collection('lyric_suggestions')
    .updateOne({ suggestionId: suggestion.suggestionId }, { $set: fields });

// The account the analysis is saved under (it needs a real user).
const analysisUserId = async (db) => {
    const admins = require('../lib/adminEmails');
    const user = await db.collection('users').findOne({ email: { $in: admins } }, { projection: { userId: 1 } });
    if (!user) throw new Error('no admin account to save the analysis under');
    return user.userId;
};

const runAnalysis = async (lyric, userId) => {
    const { processLyricAnalysis } = require('../jobs/lyricAnalysisProcessor');
    await processLyricAnalysis({
        id: `auto-${lyric.lyricId}`,
        data: { lyricId: lyric._id.toString(), userId, clientId: `auto-${lyric._id}`, lyricTitle: lyric.title },
        progress: async () => {},
    });
};

// Takes one suggestion from claimed to published (or failed/duplicate).
const publishSuggestion = async (db, suggestion, deps = {}) => {
    const { search = searchLrclib, analyze = runAnalysis, generate = generateResponse, now = new Date(), env = process.env } = deps;
    const tag = `#${suggestion.suggestionId} "${suggestion.songName}" by ${suggestion.artist}`;
    const fail = async (reason) => {
        console.log(`[lyric-autopublish] ${tag}: ${reason}`);
        await markSuggestion(db, suggestion, { 'autoPublish.status': 'failed', 'autoPublish.reason': reason });
        return { status: 'failed', reason };
    };

    try {
        const library = await db.collection('lyrics').find({}).project({ _id: 1, lyricId: 1, title: 1, artist: 1, published: 1, autoPublished: 1, review: 1 }).toArray();
        const existing = findExisting(suggestion, library);
        if (existing && existing.published) {
            console.log(`[lyric-autopublish] ${tag}: already in the library as ${existing.lyricId}`);
            await markSuggestion(db, suggestion, { status: 'completed', lyricId: existing.lyricId, 'autoPublish.status': 'duplicate' });
            return { status: 'duplicate', lyricId: existing.lyricId };
        }
        // A draft this suggestion left behind when its analysis failed or the server
        // restarted: carry on with it. Any other draft is a person's.
        const unfinished = existing && !existing.review && existing.autoPublished?.suggestionId === suggestion.suggestionId;
        if (existing && !unfinished) return fail(`a draft already exists (${existing.lyricId}); publish or delete it in the admin`);

        const requested = suggestion.autoPublish?.requested === true;
        let lyric;
        if (unfinished) {
            lyric = await db.collection('lyrics').findOne({ _id: existing._id });
            lyric.autoPublished = { ...lyric.autoPublished, requested, createdAt: now };
            await db.collection('lyrics').updateOne({ _id: lyric._id }, { $set: { autoPublished: lyric.autoPublished } });
            console.log(`[lyric-autopublish] ${tag}: picking up the unfinished draft ${lyric.lyricId}`);
        } else {
            const record = await search(suggestion);
            if (!record) return fail('no Korean or Japanese lyrics found on LRCLIB');

            const lyricsText = cleanLyrics(record.plainLyrics);
            const lineCount = lyricsText.split('\n').filter(Boolean).length;
            if (lineCount > MAX_LINES) return fail(`lyrics too long (${lineCount} lines)`);
            const language = detectLanguage(lyricsText);

            const title = displayName(record.trackName, suggestion.songName);
            const artist = displayName(record.artistName, suggestion.artist);
            const lyricId = lyricIdFor(artist, title);
            if (!hasLatin(title)) return fail(`no Latin title for the page address ("${title}"); add the lyrics by hand`);
            if (library.some((l) => l.lyricId === lyricId)) return fail(`${lyricId} already exists`);

            lyric = {
                title,
                artist,
                anime: null,
                genre: suggestion.genre || (language === 'ja' ? 'jpop' : 'kpop'),
                youtubeUrl: youtubeId(suggestion.youtubeUrl),
                published: false,
                dateCreated: now,
                lyricsText,
                language,
                isNew: true,
                lyricId,
                autoPublished: { suggestionId: suggestion.suggestionId, source: 'lrclib', lrclibId: record.id || null, upvotes: suggestion.upvotes, requested, createdAt: now },
            };
            const { insertedId } = await db.collection('lyrics').insertOne(lyric);
            lyric._id = insertedId;
            console.log(`[lyric-autopublish] ${tag}: saved draft ${lyricId} (${lineCount} lines, ${language}), analyzing`);
        }
        const { lyricId } = lyric;

        try {
            await analyze(lyric, await analysisUserId(db));
        } catch (err) {
            return fail(`analysis failed: ${err.message} (draft ${lyricId} kept)`);
        }

        let about = null;
        try {
            about = await writeAbout(db, lyric, generate);
        } catch (err) {
            console.log(`[lyric-autopublish] ${tag}: about notes failed (${err.message}); publishing without them`);
        }

        // Review before anything goes live.
        let verdict = null;
        if (reviewMode(env) === 'ai') {
            try {
                verdict = await aiReview(db, { ...lyric, about }, generate);
            } catch (err) {
                verdict = { approve: false, issues: [`AI review failed: ${err.message}`], summary: '' };
            }
        }
        if (verdict && verdict.approve) {
            await publishLyric(db, lyric, suggestion, { by: 'ai', summary: verdict.summary, issues: verdict.issues });
            console.log(`[lyric-autopublish] ${tag}: AI review passed, published /lyrics/${lyricId}${about ? ' with about notes' : ''}`);
            return { status: 'published', lyricId };
        }
        const review = {
            status: 'waiting',
            mode: reviewMode(env),
            ...(verdict && { ai: { approve: false, summary: verdict.summary, issues: verdict.issues } }),
            queuedAt: new Date(),
        };
        await db.collection('lyrics').updateOne({ _id: lyric._id }, { $set: { review } });
        await markSuggestion(db, suggestion, { 'autoPublish.status': 'in_review', lyricId });
        console.log(`[lyric-autopublish] ${tag}: ${lyricId} is waiting in the review queue${verdict ? ` (AI: ${verdict.issues.join('; ') || 'no reason'})` : ''}`);
        return { status: 'in_review', lyricId };
    } catch (err) {
        return fail(err.message || String(err));
    }
};

// ---------- review ----------

const reviewPrompt = (lyric, lines) => `You check song pages on a language learning site before they go live.
The page was built automatically: lyrics were fetched from a public lyrics database by title and artist, then each line was translated.

Song as requested: "${lyric.title}"${lyric.artist ? ` by ${lyric.artist}` : ''}, language: ${LANGUAGE_NAMES[lyric.language] || lyric.language}.

Lyrics (first 60 lines):
${String(lyric.lyricsText || '').split('\n').slice(0, 60).join('\n')}

Sample line translations:
${lines.slice(0, 15).join('\n')}

"About the song" notes:
${lyric.about?.meaning || '(none)'}

Reject (approve=false) if any of these is true:
- The text is not song lyrics (an error message, a description, a track list, mostly timestamps or credits).
- Most of the lyrics are romanized instead of written in ${LANGUAGE_NAMES[lyric.language] || 'the native script'}.
- You recognize the song and these lyrics are clearly a different song. If you don't know the song, don't reject for this.
- Big chunks are garbled, cut off after a few lines, or the same block is pasted many times beyond normal choruses.
- The translations are clearly wrong for their lines.
- The notes say something the lyrics don't support or are written badly.
- The page would embarrass a learning site (hate speech; sexual content involving minors).
Normal song themes (heartbreak, violence in metaphors, swearing) are fine.

Answer JSON only: {"approve": true or false, "issues": ["short reason", ...], "summary": "one sentence on what you checked"}`;

const aiReview = async (db, lyric, generate = generateResponse) => {
    const groups = await loadGroups(db, lyric);
    const lines = translatedLines(groups);
    const issues = [];
    const lineCount = String(lyric.lyricsText || '').split('\n').filter(Boolean).length;
    if (lineCount < 8) issues.push(`only ${lineCount} lines`);
    if (groups.length < 3) issues.push(`only ${groups.length} line groups analyzed`);
    if (issues.length) return { approve: false, issues, summary: 'Failed the automatic checks.' };
    const out = await generate(reviewPrompt(lyric, lines), 'gemini');
    const approve = out && out.approve === true;
    const aiIssues = (Array.isArray(out?.issues) ? out.issues : []).filter((i) => typeof i === 'string' && i.trim()).slice(0, 5);
    return { approve, issues: aiIssues, summary: typeof out?.summary === 'string' ? out.summary : '' };
};

const publishLyric = async (db, lyric, suggestion, review) => {
    const date = new Date();
    await db.collection('lyrics').updateOne({ _id: lyric._id }, {
        $set: { published: true, 'autoPublished.date': date, review: { status: 'approved', ...review, reviewedAt: date } },
    });
    await invalidateLyricsCache(lyric.lyricId);
    if (suggestion) {
        await markSuggestion(db, suggestion, { status: 'completed', lyricId: lyric.lyricId, 'autoPublish.status': 'published', 'autoPublish.publishedAt': date });
    }
};

// A person's decision from the admin Review queue. action: 'publish' | 'reject'.
const reviewLyric = async (db, lyricObjectId, action, reviewer = 'admin') => {
    const lyric = await db.collection('lyrics').findOne({ _id: lyricObjectId });
    if (!lyric) return { ok: false, status: 404, message: 'Song not found' };
    if (lyric.review?.status !== 'waiting') return { ok: false, status: 409, message: 'This song is not waiting for review' };
    const suggestion = lyric.autoPublished?.suggestionId != null
        ? await db.collection('lyric_suggestions').findOne({ suggestionId: lyric.autoPublished.suggestionId })
        : null;
    if (action === 'publish') {
        await publishLyric(db, lyric, suggestion, { by: reviewer, ai: lyric.review.ai || null });
        console.log(`[lyric-autopublish] ${lyric.lyricId}: published from the review queue by ${reviewer}`);
        return { ok: true, published: true, lyricId: lyric.lyricId };
    }
    if (action === 'reject') {
        await db.collection('lyrics').updateOne({ _id: lyric._id }, {
            $set: { review: { ...lyric.review, status: 'rejected', by: reviewer, reviewedAt: new Date() } },
        });
        if (suggestion) await markSuggestion(db, suggestion, { 'autoPublish.status': 'rejected', 'autoPublish.reason': `rejected in review by ${reviewer}` });
        console.log(`[lyric-autopublish] ${lyric.lyricId}: rejected in the review queue by ${reviewer} (draft kept)`);
        return { ok: true, published: false, lyricId: lyric.lyricId };
    }
    return { ok: false, status: 400, message: 'action must be publish or reject' };
};

const backfillAbout = async (db, limit = ABOUT_BACKFILL_PER_RUN, generate = generateResponse) => {
    const lyrics = await db.collection('lyrics')
        .find({ published: true, about: { $exists: false }, 'aboutTries': { $not: { $gte: 2 } } })
        .project({ _id: 1, lyricId: 1, title: 1, artist: 1, language: 1 })
        .sort({ dateCreated: -1 })
        .limit(limit)
        .toArray();
    let written = 0;
    for (const lyric of lyrics) {
        try {
            if (await writeAbout(db, lyric, generate)) written++;
            else await db.collection('lyrics').updateOne({ _id: lyric._id }, { $inc: { aboutTries: 1 } });
        } catch (err) {
            console.log(`[lyric-about] ${lyric.lyricId}: ${err.message}`);
            await db.collection('lyrics').updateOne({ _id: lyric._id }, { $inc: { aboutTries: 1 } });
        }
    }
    if (lyrics.length) console.log(`[lyric-about] wrote about notes for ${written}/${lyrics.length} songs`);
    return written;
};

// ---------- songs asked for by name ----------

const MAX_QUEUE_CALL = 20;
const cleanText = (v) => (typeof v === 'string' && v.trim() && v.trim().length <= 120 ? v.trim() : null);

// Puts songs at the front of the line without votes. Each song is
// { songName, artist, youtubeUrl?, language? } or { suggestionId }. Reuses the
// suggestion if someone already made one. Returns what happened to each.
const queueSongs = async (db, songs, now = new Date()) => {
    const library = await db.collection('lyrics').find({}).project({ lyricId: 1, title: 1, artist: 1, published: 1 }).toArray();
    const suggestions = await db.collection('lyric_suggestions').find({}).toArray();
    const results = [];
    for (const song of songs) {
        const songName = cleanText(song?.songName);
        const artist = cleanText(song?.artist);
        const byId = Number.isInteger(song?.suggestionId) ? song.suggestionId : null;
        if (byId === null && !(songName && artist)) {
            results.push({ status: 'invalid', reason: 'needs songName and artist, or a suggestionId' });
            continue;
        }
        const same = suggestions.filter((s) => (byId !== null
            ? s.suggestionId === byId
            : titleMatches(s.songName, songName) && artistMatches(s.artist, artist)));
        const open = same.find((s) => ['pending', 'approved'].includes(s.status));
        if (byId !== null && !same.length) {
            results.push({ suggestionId: byId, status: 'not_found' });
            continue;
        }
        const wanted = byId !== null ? same[0] : { songName, artist };
        const name = { songName: wanted.songName, artist: wanted.artist };
        const live = findExisting(name, library.filter((l) => l.published));
        if (live) {
            results.push({ ...name, status: 'already_live', lyricId: live.lyricId });
            continue;
        }
        // A person said no to this one, or is still to decide.
        const settled = same.find((s) => s.status === 'rejected' || ['rejected', 'in_review'].includes(s.autoPublish?.status));
        if (settled) {
            results.push({ ...name, suggestionId: settled.suggestionId, status: settled.autoPublish?.status === 'in_review' ? 'in_review' : 'rejected' });
            continue;
        }
        const video = youtubeId(song.youtubeUrl) ? song.youtubeUrl.trim() : null;
        if (open) {
            const working = open.autoPublish?.status === 'working';
            await markSuggestion(db, open, {
                'autoPublish.requested': true,
                'autoPublish.requestedAt': now,
                ...(!working && { 'autoPublish.status': 'queued', 'autoPublish.attempts': 0, 'autoPublish.reason': null }),
                ...(video && { youtubeUrl: video }),
            });
            results.push({ ...name, suggestionId: open.suggestionId, status: working ? 'working' : 'queued' });
            continue;
        }
        const { nextSuggestionId } = require('../controllers/lyrics/lyricSuggestions');
        const suggestion = {
            suggestionId: await nextSuggestionId(db),
            songName: wanted.songName,
            artist: wanted.artist,
            userId: await analysisUserId(db),
            dateCreated: now,
            upvotes: 0,
            genre: null,
            youtubeUrl: video,
            language: ['ko', 'ja'].includes(song.language) ? song.language : null,
            status: 'approved',
            autoPublish: { requested: true, requestedAt: now, status: 'queued', attempts: 0 },
        };
        await db.collection('lyric_suggestions').insertOne(suggestion);
        suggestions.push(suggestion);
        results.push({ ...name, suggestionId: suggestion.suggestionId, status: 'queued' });
    }
    return results;
};

// Where every requested song stands, with the reason when it isn't live.
const queueStatus = async (db) => {
    const rows = await db.collection('lyric_suggestions').find({ 'autoPublish.requested': true }).toArray();
    const drafts = await db.collection('lyrics').find({ 'review.status': 'waiting' }).project({ lyricId: 1, review: 1 }).toArray();
    const issues = new Map(drafts.map((d) => [d.lyricId, d.review?.ai?.issues || []]));
    return rows.map((s) => ({
        suggestionId: s.suggestionId,
        songName: s.songName,
        artist: s.artist,
        status: s.autoPublish.status,
        lyricId: s.lyricId || null,
        reason: s.autoPublish.reason || (s.autoPublish.status === 'in_review' ? (issues.get(s.lyricId) || []).join('; ') : '') || null,
        attempts: s.autoPublish.attempts || 0,
    }));
};

// Works through the requested songs one after another until none is left or the
// day's limit is reached.
const drainQueue = async (db, env, publish = publishSuggestion) => {
    const done = [];
    for (;;) {
        const now = new Date();
        if (await madeInLastDay(db, now, true) >= queuePerDay(env)) break;
        const suggestion = await claimNext(db, env, now, true);
        if (!suggestion) break;
        const result = await publish(db, suggestion, { now, env });
        done.push({ suggestionId: suggestion.suggestionId, ...result });
    }
    if (done.length) console.log(`[lyric-autopublish] requested songs: ${JSON.stringify(done)}`);
    return done;
};

let running = false;
let queueWaiting = false;

// Starts on the requested songs now, or right after the run in progress.
const runQueue = async (env = process.env) => {
    if (!isEnabled(env)) return;
    if (running) { queueWaiting = true; return; }
    running = true;
    try {
        do {
            queueWaiting = false;
            await drainQueue(getDb(), env);
        } while (queueWaiting);
    } catch (err) {
        console.error('[lyric-autopublish] queue run failed:', err);
    } finally {
        running = false;
    }
};

const runOnce = async (env = process.env, now = new Date()) => {
    if (running) return { skipped: 'busy' };
    running = true;
    try {
        const db = getDb();
        const result = {};
        if (isEnabled(env)) {
            result.queue = await drainQueue(db, env);
            const done = await madeInLastDay(db, now);
            if (done >= perDay(env)) {
                result.publish = `limit reached (${done}/${perDay(env)} in 24h)`;
            } else {
                const suggestion = await claimNext(db, env, now);
                result.publish = suggestion ? await publishSuggestion(db, suggestion, { now, env }) : 'nothing to publish';
            }
            console.log(`[lyric-autopublish] run: ${JSON.stringify(result.publish)}`);
        }
        if (backfillEnabled(env)) result.about = await backfillAbout(db);
        const sync = require('./lyricSync');
        if (sync.backfillEnabled(env)) result.sync = await sync.backfillSync(db, sync.perRun(env));
        return result;
    } catch (err) {
        console.error('[lyric-autopublish] run failed:', err);
        return { error: err.message };
    } finally {
        running = false;
        if (queueWaiting) setImmediate(() => runQueue(env));
    }
};

const startLyricAutoPublishScheduler = (env = process.env) => {
    const sync = require('./lyricSync');
    console.log(`[lyric-autopublish] ${isEnabled(env) ? `ON, ${perDay(env)}/day, min ${minVotes(env)} votes, review ${reviewMode(env)}` : 'off'}; about backfill ${backfillEnabled(env) ? 'on' : 'off'}; line timings ${sync.backfillEnabled(env) ? `on, ${sync.perRun(env)}/run` : 'off'}`);
    if (!isEnabled(env) && !backfillEnabled(env) && !sync.backfillEnabled(env)) return null;
    setTimeout(() => runOnce(env), FIRST_RUN_DELAY_MS).unref?.();
    const timer = setInterval(() => runOnce(env), RUN_INTERVAL_MS);
    timer.unref?.();
    return timer;
};

module.exports = {
    startLyricAutoPublishScheduler,
    runOnce,
    publishSuggestion,
    queueSongs,
    queueStatus,
    drainQueue,
    runQueue,
    queuePerDay,
    MAX_QUEUE_CALL,
    reviewLyric,
    aiReview,
    reviewMode,
    backfillAbout,
    writeAbout,
    // pure helpers, exported for tests
    normArtist,
    normTitle,
    artistMatches,
    titleMatches,
    findExisting,
    detectLanguage,
    cleanLyrics,
    pickRecord,
    youtubeId,
    lyricIdFor,
    displayName,
    validAbout,
    translatedLines,
    isEnabled,
    perDay,
    minVotes,
};
