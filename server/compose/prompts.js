// Where practice sentences come from:
// - level:   new sentences written for the learner's level, weaving in words and
//            grammar they've saved and the kinds of mistakes they keep making.
// - grammar: one sentence per grammar point they've saved.
// - mine:    sentences they analyzed themselves, shown as the translation, so
//            they rebuild sentences they've already studied.
const crypto = require('crypto');
const { promptCall, streamGemini, PROMPT_MODEL } = require('./llm');
const { parsePartialJson } = require('../lib/partialJson');
const { nameOf } = require('./languages');

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const SOURCES = ['level', 'grammar', 'mine'];
const SET_SIZE = 8;

const LEVEL_GUIDE = {
    beginner: 'Short everyday sentences, 4-8 words in the source. Present, past and future; basic particles; common verbs and adjectives; wanting, liking, going, having. No idioms.',
    intermediate: 'Sentences of 8-14 words with one connective or pattern (because, while, if, in order to, try doing, have to, seems like), reported speech, comparisons, a mix of daily life and opinions.',
    advanced: 'Natural sentences of 12-20 words with nuance: honorifics, softeners, conjecture, concession, idiomatic expressions, written vs spoken register, news or workplace topics.',
};

const ITEM_SCHEMA = {
    type: 'object',
    additionalProperties: false,
    properties: {
        native: { type: 'string' },
        context: { type: 'string' },
        references: { type: 'array', items: { type: 'string' } },
        focus: { type: 'array', items: { type: 'string' } },
        hints: {
            type: 'array',
            items: {
                type: 'object', additionalProperties: false,
                properties: { word: { type: 'string' }, meaning: { type: 'string' } },
                required: ['word', 'meaning'],
            },
        },
    },
    required: ['native', 'context', 'references', 'focus', 'hints'],
};
const SET_SCHEMA = {
    type: 'object',
    additionalProperties: false,
    properties: { items: { type: 'array', items: ITEM_SCHEMA } },
    required: ['items'],
};

const newId = () => crypto.randomBytes(9).toString('base64url');

// What the learner keeps getting wrong, from their recent graded answers.
const weakSpots = async (db, userId, language) => {
    const recent = await db.collection('compose_attempts')
        .find({ userId, language, 'result.errors.0': { $exists: true } }, { projection: { 'result.errors': 1 } })
        .sort({ createdAt: -1 }).limit(40).toArray();
    const byType = {};
    for (const a of recent) {
        for (const e of a.result.errors || []) {
            if (e.severity !== 'error' || e.type === 'meaning' || e.type === 'other') continue;
            const t = byType[e.type] || (byType[e.type] = { type: e.type, count: 0, examples: [] });
            t.count += 1;
            if (t.examples.length < 3 && e.wrong && e.fix) t.examples.push(`${e.wrong} → ${e.fix}`);
        }
    }
    return Object.values(byType).sort((a, b) => b.count - a.count).slice(0, 4);
};

const learnerItems = async (db, userId, language) => {
    const [words, grammar] = await Promise.all([
        db.collection('words').find({ userId, originalLanguage: language }, { projection: { originalWord: 1, translatedWord: 1 } })
            .sort({ dateSaved: -1 }).limit(40).toArray(),
        db.collection('saved_grammar').find({ userId, language }, { projection: { pattern: 1, explanation: 1, grammarId: 1 } })
            .sort({ dateSaved: -1 }).limit(20).toArray(),
    ]);
    return { words, grammar };
};

const setSystem = ({ language, nativeLanguage, level, source }) => {
    const target = nameOf(language);
    const native = nameOf(nativeLanguage);
    return [
        `You write translation exercises for a ${native} speaker learning ${target}. Each exercise is one sentence in ${native} that the learner will translate into ${target}.`,
        `Level: ${level}. ${LEVEL_GUIDE[level]}`,
        '',
        'Rules:',
        `- "native": the sentence in natural, everyday ${native}. It must be something a real person would say or write: specific and vivid (names, places, food, K-dramas, work, friends, travel), never generic textbook filler like "I am a student". Vary topics, tense, and sentence type (statements, questions, requests) across the set.`,
        `- "context": a few words in ${native} on who is talking to whom, which settles politeness (e.g. "to a coworker", "texting a close friend"). Mix polite and casual across the set.`,
        `- "references": 2 or 3 correct, natural ${target} translations that differ in wording or structure. The first is the most natural one for the context.`,
        `- "focus": 1-2 short labels for what the sentence practices, written as the ${target} grammar pattern or word (e.g. "-러 가다", "에 vs 에서", "〜ながら").`,
        `- "hints": 1-3 ${target} words in dictionary form the learner may not know, with ${native} meanings. Never hint the main grammar point.`,
        source === 'grammar'
            ? '- Write exactly one exercise per grammar point listed, in the order given, and make that point the natural way to say the sentence.'
            : '- If saved words or grammar are listed, use them in at most 3 sentences, only where they fit naturally. If recent mistakes are listed, write at most 2 sentences that make the learner face that same issue again (never reusing the old sentence). Every other sentence covers a fresh everyday topic. No two sentences share a topic or main verb.',
        `- Hints are for words a ${level} learner probably does not know yet. Skip basic words (now, today, book, eat, go).`,
    ].join('\n');
};

const setUser = ({ count, words, grammar, weak, source, recent = [] }) => [
    `Write ${count} exercises.`,
    grammar.length ? `${source === 'grammar' ? 'Grammar points (one exercise each)' : 'Grammar the learner saved'}:\n${grammar.map((g) => `- ${g.pattern}${g.explanation ? ` (${String(g.explanation).slice(0, 90)})` : ''}`).join('\n')}` : '',
    source !== 'grammar' && words.length ? `Words the learner saved: ${words.map((w) => `${w.originalWord} (${w.translatedWord})`).join(', ')}` : '',
    weak.length ? `Recent mistakes:\n${weak.map((w) => `- ${w.type} x${w.count}${w.examples.length ? `: ${w.examples.join('; ')}` : ''}`).join('\n')}` : '',
    recent.length ? `Sentences this learner already had. Do not repeat or lightly reword any of them; pick different situations and different main verbs:\n${recent.map((r) => `- ${r}`).join('\n')}` : '',
].filter(Boolean).join('\n\n');

// What the learner was asked lately, newest first, so new sets don't repeat it.
const sameSentence = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const recentNatives = async (db, userId, language, limit = 40) => {
    const rows = await db.collection('compose_prompts').find({ userId, language }, { projection: { _id: 0, native: 1 } })
        .sort({ createdAt: -1 }).limit(limit * 2).toArray();
    const seen = new Set();
    const out = [];
    for (const r of rows) {
        const key = sameSentence(r.native);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(r.native);
        if (out.length >= limit) break;
    }
    return out;
};

const cleanItem = (it) => ({
    native: String(it.native || '').trim().slice(0, 300),
    context: String(it.context || '').trim().slice(0, 80),
    references: (it.references || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 3),
    focus: (it.focus || []).map((s) => String(s).trim().slice(0, 40)).filter(Boolean).slice(0, 2),
    hints: (it.hints || []).filter((h) => h && h.word).map((h) => ({ word: String(h.word).slice(0, 40), meaning: String(h.meaning || '').slice(0, 80) })).slice(0, 3),
});

const validItem = (i) => i.native && i.references.length;

// Writes the set with Gemini, streamed: onItem fires for each exercise as soon
// as the model has finished it, so the page can show the first sentence while
// the rest are still being written. Falls back to a plain call.
const fromLLM = async (db, { userId, language, nativeLanguage, level, source }, { onItem, size = SET_SIZE, avoid = [] } = {}) => {
    const [{ words, grammar: allGrammar }, weak, recent] = await Promise.all([
        learnerItems(db, userId, language),
        weakSpots(db, userId, language),
        recentNatives(db, userId, language).catch(() => []),
    ]);
    const used = new Set([...recent, ...avoid].map(sameSentence));
    let grammar = allGrammar;
    if (source === 'grammar') {
        if (!allGrammar.length) return { items: [], empty: 'grammar' };
        grammar = [...allGrammar].sort(() => Math.random() - 0.5).slice(0, SET_SIZE);
    } else {
        grammar = allGrammar.slice(0, 8);
    }
    const shuffledWords = [...words].sort(() => Math.random() - 0.5).slice(0, 15);
    const count = source === 'grammar' ? grammar.length : size;
    const args = {
        feature: 'composeSentences',
        name: 'exercises',
        schema: SET_SCHEMA,
        system: setSystem({ language, nativeLanguage, level, source }),
        user: setUser({ count, words: shuffledWords, grammar, weak, source, recent: [...avoid, ...recent] }),
    };

    const items = [];
    const emit = async (raw) => {
        const it = cleanItem(raw || {});
        if (!validItem(it) || items.length >= count) return;
        // A sentence they already had (or the same one twice in this set) is dropped; the set is just shorter.
        const key = sameSentence(it.native);
        if (used.has(key)) return;
        used.add(key);
        items.push(it);
        if (onItem) await onItem(it, items.length - 1);
    };
    let model = PROMPT_MODEL;
    try {
        let seen = 0;
        let queue = Promise.resolve();
        const data = await streamGemini({
            ...args,
            model: PROMPT_MODEL,
            onText: (raw) => {
                // An item is finished once the next one has started.
                const partial = parsePartialJson(raw);
                const list = Array.isArray(partial?.items) ? partial.items : [];
                while (seen < list.length - 1) {
                    const it = list[seen++];
                    queue = queue.then(() => emit(it));
                }
            },
        });
        await queue;
        const list = data.items || [];
        for (; seen < list.length; seen++) await emit(list[seen]);
    } catch (e) {
        if (items.length) {
            console.error('compose: prompt stream broke after', items.length, 'items', e.message);
        } else {
            console.error('compose: prompt stream failed, falling back', e.message);
            const out = await promptCall(args);
            model = out.model;
            for (const it of out.data.items || []) await emit(it);
        }
    }
    return { items, model, weak };
};

// The learner's own analyzed sentences, newest 200, a random handful.
const fromMine = async (db, { userId, language, nativeLanguage }) => {
    const rows = await db.collection('sentences').aggregate([
        { $match: { userId, originalLanguage: language, translationLanguage: nativeLanguage, 'analysis.sentence.translation': { $exists: true } } },
        { $sort: { dateCreated: -1 } },
        { $limit: 200 },
        { $project: { text: 1, translation: '$analysis.sentence.translation', sentenceId: 1 } },
        { $sample: { size: 40 } },
    ]).toArray();
    const seen = new Set();
    const items = [];
    for (const r of rows) {
        const text = String(r.text || '').trim();
        const translation = String(r.translation || '').trim();
        if (text.length < 3 || text.length > 90 || !translation || translation.length > 200) continue;
        if (/\n/.test(text) || seen.has(text)) continue;
        seen.add(text);
        items.push({ native: translation, context: '', references: [text], focus: [], hints: [], sentenceId: r.sentenceId });
        if (items.length >= SET_SIZE) break;
    }
    return { items, model: 'library', empty: items.length ? null : 'mine' };
};

// A set row plus its prompts. status: ready (made ahead, unclaimed),
// active (being answered), done.
const createSet = async (db, { userId, language, nativeLanguage, level, source, starter }, status) => {
    const set = { setId: newId(), userId, language, nativeLanguage, level, source, status, size: 0, createdAt: new Date() };
    if (starter) set.starter = starter;
    if (status === 'active') set.startedAt = set.createdAt;
    await db.collection('compose_sets').insertOne(set);
    return set;
};

const savePrompt = async (db, set, item, index, model) => {
    const doc = {
        promptId: newId(), setId: set.setId, index, userId: set.userId, language: set.language, nativeLanguage: set.nativeLanguage,
        level: set.level, source: set.source, ...item, model, createdAt: new Date(),
    };
    await db.collection('compose_prompts').insertOne(doc);
    return doc;
};

// Build a whole set. onPrompt (optional) gets each saved prompt as it is ready.
// `first` (optional) is a ready-made sentence that opens the set, such as the
// starter someone answered on Home; the model writes the rest.
const buildSet = async (db, params, { status = 'active', onPrompt, first } = {}) => {
    const set = await createSet(db, params, status);
    const docs = [];
    let chain = Promise.resolve();
    const store = (item, index, model) => {
        chain = chain.then(async () => {
            const doc = await savePrompt(db, set, item, index, model);
            docs.push(doc);
            if (onPrompt) await onPrompt(publicPrompt(doc), set.setId);
        });
        return chain;
    };
    let out;
    if (params.source === 'mine') {
        out = await fromMine(db, params);
        for (let i = 0; i < out.items.length; i++) await store(out.items[i], i, out.model);
    } else if (first) {
        await store(cleanItem(first), 0, 'starter');
        // If the model fails here the set is just the starter, which is still a set.
        out = await fromLLM(db, params, { onItem: (item, i) => store(item, i + 1, PROMPT_MODEL), size: SET_SIZE - 1, avoid: [first.native] })
            .catch((e) => { console.error('compose: starter set, rest failed', e.message); return { items: [], model: 'starter' }; });
    } else {
        out = await fromLLM(db, params, { onItem: (item, i) => store(item, i, PROMPT_MODEL) });
    }
    await chain;
    await db.collection('compose_sets').updateOne({ setId: set.setId }, { $set: { size: docs.length, model: out.model } });
    if (!docs.length) await db.collection('compose_sets').deleteOne({ setId: set.setId });
    return { setId: set.setId, empty: out.empty || null, weak: out.weak || [], prompts: docs.map(publicPrompt) };
};

const READY_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const readyQuery = ({ userId, language, nativeLanguage, level, source }) => ({
    userId, language, nativeLanguage, source, ...(source === 'mine' ? {} : { level }),
    status: 'ready', size: { $gt: 0 }, createdAt: { $gte: new Date(Date.now() - READY_MAX_AGE_MS) },
});

// Take a set that was written ahead of time, if one is waiting.
const claimReadySet = async (db, params) => {
    const set = await db.collection('compose_sets').findOneAndUpdate(
        readyQuery(params),
        { $set: { status: 'active', startedAt: new Date() } },
        { sort: { createdAt: 1 }, returnDocument: 'after' },
    );
    if (!set) return null;
    const prompts = await db.collection('compose_prompts').find({ setId: set.setId }).sort({ index: 1 }).toArray();
    if (!prompts.length) return null;
    return { setId: set.setId, prompts: prompts.map(publicPrompt) };
};

// Write a set ahead of time so the next Start is instant. One waiting set per
// combination, a few per learner, never two at once for the same combination.
const inFlight = new Set();
const prefetchSet = async (db, params) => {
    if (params.source === 'mine') return false;
    const key = [params.userId, params.language, params.nativeLanguage, params.level, params.source].join('|');
    if (inFlight.has(key)) return true;
    const [have, total] = await Promise.all([
        db.collection('compose_sets').countDocuments(readyQuery(params)),
        db.collection('compose_sets').countDocuments({ userId: params.userId, status: 'ready' }),
    ]);
    if (have > 0) return true;
    if (total >= 4) return false;
    inFlight.add(key);
    buildSet(db, params, { status: 'ready' })
        .catch((e) => console.error('compose: prefetch failed', e.message))
        .finally(() => inFlight.delete(key));
    return true;
};

// What the page sees before answering: no reference answers.
const publicPrompt = (p) => ({
    promptId: p.promptId, native: p.native, context: p.context, focus: p.focus, hints: p.hints, source: p.source, level: p.level,
});

module.exports = { buildSet, claimReadySet, prefetchSet, publicPrompt, weakSpots, LEVELS, SOURCES, SET_SIZE, SET_SCHEMA, setSystem, setUser, cleanItem, sameSentence };
