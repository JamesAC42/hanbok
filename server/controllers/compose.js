// Composition practice ("Write it"): the learner sees a sentence in their own
// language, writes or says it in the language they're learning, and a
// reasoning model grades it. See server/docs/COMPOSE.md.
const crypto = require('crypto');
const { getDb } = require('../database');
const { langOr } = require('../compose/languages');
const { buildSet, weakSpots, LEVELS, SOURCES } = require('../compose/prompts');
const { gradeAnswer } = require('../compose/grade');
const { allowanceFor, planTable, SETS_PER_DAY } = require('../compose/limits');
const { speakText } = require('../compose/audio');

const TRANSCRIBE_MODEL = process.env.COMPOSE_TRANSCRIBE_MODEL || 'gpt-4o-transcribe';
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
const DAY_MS = 24 * 60 * 60 * 1000;

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const newId = () => crypto.randomBytes(10).toString('base64url');

const loadUser = (db, req) => db.collection('users').findOne(
    { userId: req.session.user.userId },
    { projection: { userId: 1, tier: 1, name: 1 } },
);

const fail = (res, e, label, msg = 'Something went wrong. Please try again.') => {
    console.error(`compose ${label}`, e);
    res.status(500).json({ success: false, error: msg });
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
        const [allowance, weak, week, savedGrammar, mineCount] = await Promise.all([
            allowanceFor(db, user),
            weakSpots(db, user.userId, language),
            db.collection('compose_attempts').find(
                { userId: user.userId, language, createdAt: { $gte: since }, counted: true },
                { projection: { 'result.score': 1 } },
            ).toArray(),
            db.collection('saved_grammar').countDocuments({ userId: user.userId, language }),
            db.collection('sentences').countDocuments({ userId: user.userId, originalLanguage: language }, { limit: 3 }),
        ]);
        const scores = week.map((a) => a.result?.score).filter(Number.isFinite);
        res.json({
            ...base,
            allowance,
            weak,
            week: { answered: scores.length, avgScore: scores.length ? Math.round(scores.reduce((s, x) => s + x, 0) / scores.length) : null },
            has: { grammar: savedGrammar > 0, mine: mineCount >= 3 },
        });
    } catch (e) { fail(res, e, 'overview'); }
};

// POST /api/compose/set { language, nativeLanguage, level, source }
const startSet = async (req, res) => {
    const language = langOr(req.body?.language, 'ko');
    const nativeLanguage = langOr(req.body?.nativeLanguage, 'en');
    const level = LEVELS.includes(req.body?.level) ? req.body.level : 'beginner';
    const source = SOURCES.includes(req.body?.source) ? req.body.source : 'level';
    if (language === nativeLanguage) return res.status(400).json({ success: false, error: 'Pick a language to study that is different from your own.' });
    try {
        const db = getDb();
        const user = await loadUser(db, req);
        if (!user) return res.status(401).json({ success: false, error: 'Please sign in.' });
        const today = await db.collection('compose_sets').countDocuments({ userId: user.userId, createdAt: { $gte: new Date(Date.now() - DAY_MS) } });
        if (today >= SETS_PER_DAY) return res.status(429).json({ success: false, error: 'That is a lot of practice for one day! Come back tomorrow for more sentences.' });
        const set = await buildSet(db, { userId: user.userId, language, nativeLanguage, level, source });
        if (!set.prompts.length) {
            const msg = set.empty === 'grammar'
                ? 'Save some grammar from a breakdown first, then practice it here.'
                : set.empty === 'mine'
                    ? 'Break down a few sentences first, then come back to rebuild them.'
                    : 'Could not write sentences right now. Please try again.';
            return res.status(set.empty ? 400 : 502).json({ success: false, error: msg, empty: set.empty });
        }
        await db.collection('compose_sets').insertOne({ setId: set.setId, userId: user.userId, language, nativeLanguage, level, source, size: set.prompts.length, createdAt: new Date() });
        const allowance = await allowanceFor(db, user);
        res.json({ success: true, setId: set.setId, prompts: set.prompts, weak: set.weak, allowance });
    } catch (e) { fail(res, e, 'set', 'Could not write sentences right now. Please try again.'); }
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
    } catch (e) { fail(res, e, 'grade', 'Grading hit a snag. Your answer was not counted; please try again.'); }
};

// POST /api/compose/reveal { promptId }: "I don't know", show the answers.
const reveal = async (req, res) => {
    try {
        const db = getDb();
        const prompt = await db.collection('compose_prompts').findOne(
            { promptId: str(req.body?.promptId, 40), userId: req.session.user.userId },
            { projection: { references: 1, promptId: 1 } },
        );
        if (!prompt) return res.status(404).json({ success: false, error: 'That sentence has expired.' });
        await db.collection('compose_prompts').updateOne({ promptId: prompt.promptId }, { $set: { revealedAt: new Date() } });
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
        res.json({ success: true, text: String(out.text || '').trim() });
    } catch (e) { fail(res, e, 'transcribe', 'Could not hear that. Please try again or type it.'); }
};

const AUDIO_FIELDS = { natural: (a) => a.result?.natural, corrected: (a) => a.result?.corrected, alt0: (a) => a.result?.alternatives?.[0], alt1: (a) => a.result?.alternatives?.[1] };

// POST /api/compose/audio { attemptId, which }
const audio = async (req, res) => {
    const which = Object.keys(AUDIO_FIELDS).includes(req.body?.which) ? req.body.which : 'natural';
    try {
        const db = getDb();
        const attempt = await db.collection('compose_attempts').findOne({ attemptId: str(req.body?.attemptId, 40), userId: req.session.user.userId });
        if (!attempt) return res.status(404).json({ success: false, error: 'Not found' });
        const text = AUDIO_FIELDS[which](attempt);
        if (!text) return res.status(400).json({ success: false, error: 'Nothing to play' });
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

module.exports = { overview, startSet, grade, reveal, transcribe, audio, history };
