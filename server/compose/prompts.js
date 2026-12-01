// Where practice sentences come from:
// - level:   new sentences written for the learner's level, weaving in words and
//            grammar they've saved and the kinds of mistakes they keep making.
// - grammar: one sentence per grammar point they've saved.
// - mine:    sentences they analyzed themselves, shown as the translation, so
//            they rebuild sentences they've already studied.
const crypto = require('crypto');
const { promptCall } = require('./llm');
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

const setUser = ({ count, words, grammar, weak, source }) => [
    `Write ${count} exercises.`,
    grammar.length ? `${source === 'grammar' ? 'Grammar points (one exercise each)' : 'Grammar the learner saved'}:\n${grammar.map((g) => `- ${g.pattern}${g.explanation ? ` (${String(g.explanation).slice(0, 90)})` : ''}`).join('\n')}` : '',
    source !== 'grammar' && words.length ? `Words the learner saved: ${words.map((w) => `${w.originalWord} (${w.translatedWord})`).join(', ')}` : '',
    weak.length ? `Recent mistakes:\n${weak.map((w) => `- ${w.type} x${w.count}${w.examples.length ? `: ${w.examples.join('; ')}` : ''}`).join('\n')}` : '',
].filter(Boolean).join('\n\n');

const cleanItem = (it) => ({
    native: String(it.native || '').trim().slice(0, 300),
    context: String(it.context || '').trim().slice(0, 80),
    references: (it.references || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 3),
    focus: (it.focus || []).map((s) => String(s).trim().slice(0, 40)).filter(Boolean).slice(0, 2),
    hints: (it.hints || []).filter((h) => h && h.word).map((h) => ({ word: String(h.word).slice(0, 40), meaning: String(h.meaning || '').slice(0, 80) })).slice(0, 3),
});

const fromLLM = async (db, { userId, language, nativeLanguage, level, source }) => {
    const [{ words, grammar: allGrammar }, weak] = await Promise.all([
        learnerItems(db, userId, language),
        weakSpots(db, userId, language),
    ]);
    let grammar = allGrammar;
    if (source === 'grammar') {
        if (!allGrammar.length) return { items: [], empty: 'grammar' };
        grammar = [...allGrammar].sort(() => Math.random() - 0.5).slice(0, SET_SIZE);
    } else {
        grammar = allGrammar.slice(0, 8);
    }
    const shuffledWords = [...words].sort(() => Math.random() - 0.5).slice(0, 15);
    const count = source === 'grammar' ? grammar.length : SET_SIZE;
    const { data, model } = await promptCall({
        name: 'exercises',
        schema: SET_SCHEMA,
        system: setSystem({ language, nativeLanguage, level, source }),
        user: setUser({ count, words: shuffledWords, grammar, weak, source }),
    });
    const items = (data.items || []).map(cleanItem).filter((i) => i.native && i.references.length).slice(0, count);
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

const buildSet = async (db, { userId, language, nativeLanguage, level, source }) => {
    const out = source === 'mine'
        ? await fromMine(db, { userId, language, nativeLanguage })
        : await fromLLM(db, { userId, language, nativeLanguage, level, source });
    const setId = newId();
    const now = new Date();
    const docs = out.items.map((it, i) => ({
        promptId: newId(), setId, index: i, userId, language, nativeLanguage, level, source, ...it, model: out.model, createdAt: now,
    }));
    if (docs.length) await db.collection('compose_prompts').insertMany(docs);
    return { setId, empty: out.empty || null, weak: out.weak || [], prompts: docs.map(publicPrompt) };
};

// What the page sees before answering: no reference answers.
const publicPrompt = (p) => ({
    promptId: p.promptId, native: p.native, context: p.context, focus: p.focus, hints: p.hints, source: p.source, level: p.level,
});

module.exports = { buildSet, publicPrompt, weakSpots, LEVELS, SOURCES, SET_SIZE, SET_SCHEMA, setSystem, setUser, cleanItem };
