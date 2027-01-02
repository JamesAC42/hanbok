// Composition practice ("Write it"): the learner sees a sentence in their own
// language, writes or says it in the language they're learning, and a
// reasoning model grades it. See server/docs/COMPOSE.md.
const crypto = require('crypto');
const { getDb } = require('../database');
const { langOr } = require('../compose/languages');
const { buildSet, claimReadySet, prefetchSet, publicPrompt, weakSpots, LEVELS, SOURCES } = require('../compose/prompts');
const { gradeAnswer } = require('../compose/grade');
const { allowanceFor, planTable, SETS_PER_DAY } = require('../compose/limits');
const { speakText } = require('../compose/audio');
const { starterItem, starterOfDay, starterNotSeen } = require('../compose/seeds');
const { logComposeEvent } = require('../lib/composeEvents');
const { visitorIdentifier } = require('../utils/clientIp');

const TRANSCRIBE_MODEL = process.env.COMPOSE_TRANSCRIBE_MODEL || 'gpt-4o-transcribe';
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
const DAY_MS = 24 * 60 * 60 * 1000;

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const newId = () => crypto.randomBytes(10).toString('base64url');

const loadUser = (db, req) => db.collection('users').findOne(
    { userId: req.session.user.userId },
    { projection: { userId: 1, tier: 1, name: 1 } },
);

// Server-side events for the admin Compose tab. Never blocks or fails a request.
const note = (db, req, type, meta, setId) => {
    const user = req.session?.user;
    logComposeEvent(db, { type, meta, setId, userId: user?.userId, tier: user ? user.tier || 0 : undefined }).catch(() => {});
};

const fail = (res, e, label, msg = 'Something went wrong. Please try again.') => {
    console.error(`compose ${label}`, e);
    res.status(500).json({ success: false, error: msg });
};

// How long after an answer before Home offers the next sentence again.
const DAILY_GAP_MS = 16 * 60 * 60 * 1000;

// The sentence Home shows someone who has used Compose before: the next one
// in the set they left open, or else a starter they have not had. Never the answers.
const nextSentence = async (db, userId, language, nativeLanguage) => {
    const set = await db.collection('compose_sets').findOne(
        { userId, language, status: 'active', startedAt: { $gte: new Date(Date.now() - 7 * DAY_MS) } },
        { sort: { startedAt: -1 } },
    );
    if (set) {
        const detail = await loadSetDetail(db, set);
        const at = detail.items.findIndex((it) => !it.attempts.length && !it.revealed);
        if (at >= 0) {
            const p = detail.items[at].prompt;
            return { promptId: p.promptId, setId: set.setId, native: p.native, hints: p.hints || [], number: at + 1, size: detail.size };
        }
    }
    const had = await db.collection('compose_prompts')
        .find({ userId, language, model: 'starter' }, { projection: { _id: 0, native: 1 } }).limit(50).toArray();
    return starterNotSeen(language, nativeLanguage, had.map((p) => p.native));
};

// GET /api/compose?language=ko
const overview = async (req, res) => {
    const language = langOr(req.query.language, 'ko');
    const base = { success: true, levels: LEVELS, sources: SOURCES, plans: planTable() };
    if (!req.session?.user) return res.json({ ...base, allowance: null });
    try {
        const db = getDb();
        const user = await loadUser(db, req);
        if (!user) return res.json({ ...base, allowance: null });
        const since = new Date(Date.now() - 7 * DAY_MS);
        const [allowance, weak, week, savedGrammar, mineCount, everCount] = await Promise.all([
            allowanceFor(db, user),
            weakSpots(db, user.userId, language),
            db.collection('compose_attempts').find(
                { userId: user.userId, language, createdAt: { $gte: since }, counted: true },
                { projection: { 'result.score': 1, createdAt: 1 } },
            ).toArray(),
            db.collection('saved_grammar').countDocuments({ userId: user.userId, language }),
            db.collection('sentences').countDocuments({ userId: user.userId, originalLanguage: language }, { limit: 3 }),
            db.collection('compose_attempts').countDocuments({ userId: user.userId }, { limit: 1 }),
        ]);
        const scores = week.map((a) => a.result?.score).filter(Number.isFinite);
        const nativeLanguage = langOr(req.query.nativeLanguage, 'en');
        // Someone who has written before gets their next sentence on Home, once a day.
        const wroteToday = week.some((a) => Date.now() - new Date(a.createdAt).getTime() < DAILY_GAP_MS);
        const next = everCount > 0 && allowance.left > 0 && !wroteToday
            ? await nextSentence(db, user.userId, language, nativeLanguage).catch(() => null)
            : null;
        res.json({
            ...base,
            allowance,
            weak,
            week: { answered: scores.length, avgScore: scores.length ? Math.round(scores.reduce((s, x) => s + x, 0) / scores.length) : null },
            has: { grammar: savedGrammar > 0, mine: mineCount >= 3 },
            // Has this person ever answered a sentence, in any language? The home page shows
            // the big "new" card until they have, with a starter sentence to answer right there.
            tried: everCount > 0,
            starter: everCount > 0 || allowance.left <= 0 ? null : starterOfDay(language, nativeLanguage),
            next,
        });
    } catch (e) { fail(res, e, 'overview'); }
};

const setParams = (body, userId) => ({
    userId,
    language: langOr(body?.language, 'ko'),
    nativeLanguage: langOr(body?.nativeLanguage, 'en'),
    level: LEVELS.includes(body?.level) ? body.level : 'beginner',
    source: SOURCES.includes(body?.source) ? body.source : 'level',
});

// POST /api/compose/set { language, nativeLanguage, level, source, starter? }
// `starter` is the key of the sentence someone answered on Home: the set opens
// with it (beginner, new sentences) and the model writes the rest.
// Streams newline-delimited JSON so the first sentence shows as soon as it
// exists: {type:'start'}, {type:'prompt', prompt} per sentence, then
// {type:'done'} (or {type:'error'}). A set written ahead of time comes back
// whole in one 'prompt' burst. Either way the next set starts writing.
const startSet = async (req, res) => {
    let params = setParams(req.body, req.session.user.userId);
    const first = typeof req.body?.starter === 'string' ? starterItem(params.language, params.nativeLanguage, req.body.starter) : null;
    if (first) params = { ...params, level: 'beginner', source: 'level', starter: str(req.body.starter, 20) };
    if (params.language === params.nativeLanguage) return res.status(400).json({ success: false, error: 'Pick a language to study that is different from your own.' });
    let db;
    let user;
    try {
        db = getDb();
        user = await loadUser(db, req);
        if (!user) return res.status(401).json({ success: false, error: 'Please sign in.' });
        const today = await db.collection('compose_sets').countDocuments({ userId: user.userId, createdAt: { $gte: new Date(Date.now() - DAY_MS) } });
        if (today >= SETS_PER_DAY) note(db, req, 'set_failed', { reason: 'daily_cap', source: params.source, level: params.level });
        if (today >= SETS_PER_DAY) return res.status(429).json({ success: false, error: 'That is a lot of practice for one day! Come back tomorrow for more sentences.' });
    } catch (e) { return fail(res, e, 'set'); }

    // Close any set left open in this language: starting fresh replaces it.
    await db.collection('compose_sets').updateMany(
        { userId: user.userId, language: params.language, status: 'active' },
        { $set: { status: 'done', finishedAt: new Date(), endedBy: 'new_set' } },
    ).catch(() => {});

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    const send = (obj) => { if (!res.writableEnded) res.write(`${JSON.stringify(obj)}\n`); };
    const allowance = await allowanceFor(db, user).catch(() => null);

    try {
        const ready = first ? null : await claimReadySet(db, params);
        if (ready) {
            send({ type: 'start', setId: ready.setId, allowance, ready: true });
            ready.prompts.forEach((prompt) => send({ type: 'prompt', prompt }));
            send({ type: 'done', count: ready.prompts.length });
        } else {
            let started = false;
            const set = await buildSet(db, params, {
                first,
                onPrompt: async (prompt, setId) => {
                    if (!started) { started = true; send({ type: 'start', setId, allowance }); }
                    send({ type: 'prompt', prompt });
                },
            });
            if (!set.prompts.length) {
                const msg = set.empty === 'grammar'
                    ? 'Save some grammar from a breakdown first, then practice it here.'
                    : set.empty === 'mine'
                        ? 'Break down a few sentences first, then come back to rebuild them.'
                        : 'Could not write sentences right now. Please try again.';
                send({ type: 'error', error: msg, empty: set.empty });
                note(db, req, 'set_failed', { reason: set.empty ? `empty_${set.empty}` : 'no_sentences', source: params.source, level: params.level });
            } else {
                send({ type: 'done', setId: set.setId, count: set.prompts.length });
            }
        }
    } catch (e) {
        console.error('compose set', e);
        send({ type: 'error', error: 'Could not write sentences right now. Please try again.' });
        note(db, req, 'set_failed', { reason: 'error', source: params.source, level: params.level });
    }
    res.end();
    // The set written ahead for next time is an ordinary one, without the starter.
    prefetchSet(db, { ...params, starter: undefined }).catch(() => {});
};

// POST /api/compose/prefetch { language, nativeLanguage, level, source }:
// write the next set in the background so Start is instant.
const prefetch = async (req, res) => {
    try {
        const params = setParams(req.body, req.session.user.userId);
        const ok = params.language !== params.nativeLanguage && await prefetchSet(getDb(), params);
        res.json({ success: true, queued: !!ok });
    } catch (e) { fail(res, e, 'prefetch'); }
};

// Everything the page needs to show (or resume) a set: prompts in order, each
// with its attempts and, once answered or revealed, its reference answers.
const loadSetDetail = async (db, set) => {
    const [prompts, attempts] = await Promise.all([
        db.collection('compose_prompts').find({ setId: set.setId }).sort({ index: 1 }).toArray(),
        db.collection('compose_attempts').find({ setId: set.setId, userId: set.userId }, {
            projection: { _id: 0, attemptId: 1, promptId: 1, answer: 1, input: 1, result: 1, createdAt: 1 },
        }).sort({ createdAt: 1 }).toArray(),
    ]);
    const byPrompt = {};
    attempts.forEach((a) => { (byPrompt[a.promptId] = byPrompt[a.promptId] || []).push(a); });
    const items = prompts.map((p) => {
        const tries = (byPrompt[p.promptId] || []).map((a) => ({ ...a, references: p.references }));
        // Answers stay hidden while the set can still be played; once it is done, every sentence shows them.
        const open = tries.length || p.revealedAt || set.status === 'done';
        return { prompt: publicPrompt(p), attempts: tries, revealed: p.revealedAt ? p.references : null, references: open ? p.references : null };
    });
    const done = items.filter((it) => it.attempts.length || it.revealed).length;
    return {
        setId: set.setId, level: set.level, source: set.source, language: set.language, status: set.status,
        startedAt: set.startedAt || set.createdAt, finishedAt: set.finishedAt || null, items, done, size: items.length,
    };
};

// GET /api/compose/active?language=ko: the set left open, to resume.
const active = async (req, res) => {
    try {
        const db = getDb();
        const set = await db.collection('compose_sets').findOne(
            { userId: req.session.user.userId, language: langOr(req.query.language, 'ko'), status: 'active', startedAt: { $gte: new Date(Date.now() - 7 * DAY_MS) } },
            { sort: { startedAt: -1 } },
        );
        if (!set) return res.json({ success: true, set: null });
        const detail = await loadSetDetail(db, set);
        // A set whose first sentence is still being written is not empty, just new:
        // leave it alone (the page asks for the active set while a set from Home is starting).
        if (!detail.size && Date.now() - new Date(set.startedAt).getTime() < 2 * 60 * 1000) return res.json({ success: true, set: null });
        if (!detail.size || detail.done >= detail.size) {
            await db.collection('compose_sets').updateOne({ setId: set.setId }, { $set: { status: 'done', finishedAt: new Date() } });
            return res.json({ success: true, set: null });
        }
        res.json({ success: true, set: detail });
    } catch (e) { fail(res, e, 'active'); }
};

// POST /api/compose/sets/:setId/finish
const finish = async (req, res) => {
    try {
        await getDb().collection('compose_sets').updateOne(
            { setId: str(req.params.setId, 40), userId: req.session.user.userId, status: 'active' },
            { $set: { status: 'done', finishedAt: new Date() } },
        );
        res.json({ success: true });
    } catch (e) { fail(res, e, 'finish'); }
};

// GET /api/compose/sets?language=ko: past sets with scores, newest first.
const sets = async (req, res) => {
    try {
        const db = getDb();
        const userId = req.session.user.userId;
        const rows = await db.collection('compose_sets').find(
            { userId, language: langOr(req.query.language, 'ko'), status: { $in: ['active', 'done'] }, size: { $gt: 0 } },
            { projection: { _id: 0, setId: 1, level: 1, source: 1, status: 1, size: 1, startedAt: 1, createdAt: 1 } },
        ).sort({ startedAt: -1 }).limit(30).toArray();
        const ids = rows.map((r) => r.setId);
        const stats = ids.length ? await db.collection('compose_attempts').aggregate([
            { $match: { userId, setId: { $in: ids } } },
            { $sort: { createdAt: 1 } },
            { $group: { _id: { setId: '$setId', promptId: '$promptId' }, score: { $last: '$result.score' }, errors: { $last: '$result.errors' } } },
            { $group: { _id: '$_id.setId', answered: { $sum: 1 }, avg: { $avg: '$score' }, mistakes: { $sum: { $size: { $filter: { input: { $ifNull: ['$errors', []] }, cond: { $eq: ['$$this.severity', 'error'] } } } } } } },
        ]).toArray() : [];
        const byId = Object.fromEntries(stats.map((s) => [s._id, s]));
        const out = rows
            .map((r) => ({ ...r, startedAt: r.startedAt || r.createdAt, answered: byId[r.setId]?.answered || 0, avgScore: byId[r.setId] ? Math.round(byId[r.setId].avg) : null, mistakes: byId[r.setId]?.mistakes || 0 }))
            .filter((r) => r.answered > 0 || r.status === 'active');
        res.json({ success: true, sets: out });
    } catch (e) { fail(res, e, 'sets'); }
};

// GET /api/compose/sets/:setId: one set in full, for review.
const setDetail = async (req, res) => {
    try {
        const db = getDb();
        const set = await db.collection('compose_sets').findOne({ setId: str(req.params.setId, 40), userId: req.session.user.userId });
        if (!set) return res.status(404).json({ success: false, error: 'Set not found' });
        res.json({ success: true, set: await loadSetDetail(db, set) });
    } catch (e) { fail(res, e, 'setDetail'); }
};

// POST /api/compose/grade { promptId, answer, input: 'typed' | 'voice' }
const grade = async (req, res) => {
    const answer = str(req.body?.answer, 400);
    const input = req.body?.input === 'voice' ? 'voice' : 'typed';
    if (!answer) return res.status(400).json({ success: false, error: 'Write your answer first.' });
    try {
        const db = getDb();
        const user = await loadUser(db, req);
        if (!user) return res.status(401).json({ success: false, error: 'Please sign in.' });
        const prompt = await db.collection('compose_prompts').findOne({ promptId: str(req.body?.promptId, 40), userId: user.userId });
        if (!prompt) return res.status(404).json({ success: false, error: 'That sentence has expired. Start a new set.' });
        const allowance = await allowanceFor(db, user);
        if (allowance.left <= 0) note(db, req, 'limit_hit', { level: prompt.level, source: prompt.source }, prompt.setId);
        if (allowance.left <= 0) return res.status(402).json({ success: false, limit: true, allowance, error: 'You have used all your graded answers for now.' });

        const started = Date.now();
        const { result, model } = await gradeAnswer({
            language: prompt.language, nativeLanguage: prompt.nativeLanguage, level: prompt.level,
            native: prompt.context ? `${prompt.native} (${prompt.context})` : prompt.native,
            references: prompt.references, answer, input, focus: prompt.focus,
        });
        const attemptId = newId();
        const previous = await db.collection('compose_attempts').countDocuments({ userId: user.userId, promptId: prompt.promptId });
        await db.collection('compose_attempts').insertOne({
            attemptId, userId: user.userId, tier: user.tier || 0, promptId: prompt.promptId, setId: prompt.setId,
            language: prompt.language, nativeLanguage: prompt.nativeLanguage, level: prompt.level, source: prompt.source,
            native: prompt.native, answer, input, result, model, ms: Date.now() - started, tryNumber: previous + 1,
            counted: true, createdAt: new Date(),
        });
        res.json({
            success: true, attemptId, result, references: prompt.references,
            allowance: { ...allowance, used: allowance.used + 1, left: Math.max(0, allowance.left - 1) },
        });
    } catch (e) {
        try { note(getDb(), req, 'grade_failed', { reason: String(e?.message || 'error').slice(0, 40) }); } catch { /* no db */ }
        fail(res, e, 'grade', 'Grading hit a snag. Your answer was not counted; please try again.');
    }
};

// POST /api/compose/reveal { promptId }: "I don't know", show the answers.
const reveal = async (req, res) => {
    try {
        const db = getDb();
        const prompt = await db.collection('compose_prompts').findOne(
            { promptId: str(req.body?.promptId, 40), userId: req.session.user.userId },
            { projection: { references: 1, promptId: 1, setId: 1, level: 1, source: 1 } },
        );
        if (!prompt) return res.status(404).json({ success: false, error: 'That sentence has expired.' });
        await db.collection('compose_prompts').updateOne({ promptId: prompt.promptId }, { $set: { revealedAt: new Date() } });
        note(db, req, 'reveal', { level: prompt.level, source: prompt.source }, prompt.setId);
        res.json({ success: true, references: prompt.references });
    } catch (e) { fail(res, e, 'reveal'); }
};

// POST /api/compose/transcribe { audio: base64, mime, language }
const transcribe = async (req, res) => {
    const language = langOr(req.body?.language, 'ko');
    const b64 = typeof req.body?.audio === 'string' ? req.body.audio : '';
    const mime = /^audio\/[\w.+-]+/.test(req.body?.mime || '') ? req.body.mime.split(';')[0] : 'audio/webm';
    if (!b64) return res.status(400).json({ success: false, error: 'No audio received.' });
    const buf = Buffer.from(b64, 'base64');
    if (buf.length < 800) return res.status(400).json({ success: false, error: 'That was too short to hear. Hold the mic a little longer.' });
    if (buf.length > MAX_AUDIO_BYTES) return res.status(413).json({ success: false, error: 'That recording is too long.' });
    try {
        const ext = mime.includes('mp4') || mime.includes('m4a') ? 'mp4' : mime.includes('mpeg') || mime.includes('mp3') ? 'mp3' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
        const form = new FormData();
        form.set('file', new Blob([buf], { type: mime }), `answer.${ext}`);
        form.set('model', TRANSCRIBE_MODEL);
        form.set('language', language.split('-')[0]);
        form.set('prompt', 'A language learner reading one sentence aloud. Transcribe exactly what they say, including mistakes. Do not correct grammar.');
        const r = await fetch('https://api.openai.com/v1/audio/transcriptions', {
            method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form,
        });
        const out = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(out?.error?.message || `HTTP ${r.status}`);
        note(getDb(), req, 'dictation', { language });
        res.json({ success: true, text: String(out.text || '').trim() });
    } catch (e) {
        try { note(getDb(), req, 'dictation_failed', { language }); } catch { /* no db */ }
        fail(res, e, 'transcribe', 'Could not hear that. Please try again or type it.');
    }
};

const AUDIO_FIELDS = { natural: (a) => a.result?.natural, corrected: (a) => a.result?.corrected, alt0: (a) => a.result?.alternatives?.[0], alt1: (a) => a.result?.alternatives?.[1] };

// POST /api/compose/audio { attemptId, which }
const audio = async (req, res) => {
    const which = Object.keys(AUDIO_FIELDS).includes(req.body?.which) ? req.body.which : 'natural';
    try {
        const db = getDb();
        // A reference answer of a sentence the learner revealed, or of a finished set (skipped sentences).
        if (req.body?.promptId) {
            const prompt = await db.collection('compose_prompts').findOne({ promptId: str(req.body.promptId, 40), userId: req.session.user.userId });
            if (!prompt) return res.status(404).json({ success: false, error: 'Not found' });
            const set = prompt.revealedAt ? null : await db.collection('compose_sets').findOne({ setId: prompt.setId }, { projection: { status: 1 } });
            if (!prompt.revealedAt && set?.status !== 'done') return res.status(403).json({ success: false, error: 'Answer it first' });
            const text = (prompt.references || [])[Math.max(0, Math.min(5, Number(req.body.ref) || 0))];
            if (!text) return res.status(400).json({ success: false, error: 'Nothing to play' });
            note(db, req, 'audio_play', { which: 'reference' }, prompt.setId);
            return res.json({ success: true, url: await speakText(text, prompt.language) });
        }
        const attempt = await db.collection('compose_attempts').findOne({ attemptId: str(req.body?.attemptId, 40), userId: req.session.user.userId });
        if (!attempt) return res.status(404).json({ success: false, error: 'Not found' });
        const text = AUDIO_FIELDS[which](attempt);
        if (!text) return res.status(400).json({ success: false, error: 'Nothing to play' });
        note(db, req, 'audio_play', { which }, attempt.setId);
        const url = await speakText(text, attempt.language);
        res.json({ success: true, url });
    } catch (e) { fail(res, e, 'audio', 'Audio is not available right now.'); }
};

// GET /api/compose/history?language=ko
const history = async (req, res) => {
    try {
        const db = getDb();
        const rows = await db.collection('compose_attempts')
            .find({ userId: req.session.user.userId, language: langOr(req.query.language, 'ko') }, {
                projection: { _id: 0, attemptId: 1, native: 1, answer: 1, 'result.score': 1, 'result.verdict': 1, 'result.natural': 1, 'result.errors.type': 1, createdAt: 1 },
            })
            .sort({ createdAt: -1 }).limit(50).toArray();
        res.json({ success: true, attempts: rows });
    } catch (e) { fail(res, e, 'history'); }
};

// POST /api/compose/event { type, meta, setId, visitorId }: what people tap
// around Compose, for the admin Compose tab. Open to signed-out visitors.
const eventCounts = new Map();
const event = async (req, res) => {
    const user = req.session?.user;
    const who = user?.userId || visitorIdentifier(req);
    const minute = Math.floor(Date.now() / 60000);
    const key = `${who}:${minute}`;
    const n = (eventCounts.get(key) || 0) + 1;
    eventCounts.set(key, n);
    if (eventCounts.size > 5000) for (const k of eventCounts.keys()) if (!k.endsWith(`:${minute}`)) eventCounts.delete(k);
    if (n > 60) return res.status(429).json({ success: false });
    const ok = await logComposeEvent(getDb(), {
        type: req.body?.type, setId: req.body?.setId, meta: req.body?.meta, visitorId: req.body?.visitorId,
        userId: user?.userId, tier: user ? user.tier || 0 : undefined,
    });
    res.status(ok ? 200 : 400).json({ success: ok });
};

module.exports = { overview, startSet, prefetch, active, finish, sets, setDetail, grade, reveal, transcribe, audio, history, event };
