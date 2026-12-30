// Grading a learner's translation. One reasoning-model call returns the whole
// verdict: meaning, every mistake anchored to the exact words the learner
// wrote, a minimally corrected version, how a native speaker would say it,
// other correct ways, and what they got right. The server then pins each
// mistake to character offsets in the answer so the page can mark it in place.
const { gradeCall } = require('./llm');
const { nameOf } = require('./languages');

const ERROR_TYPES = ['particle', 'conjugation', 'tense', 'politeness', 'word_choice', 'spelling', 'word_order', 'missing', 'extra', 'spacing', 'meaning', 'other'];
const VERDICTS = ['perfect', 'great', 'close', 'partial', 'off', 'wrong_language'];

const GRADE_SCHEMA = {
    type: 'object',
    additionalProperties: false,
    properties: {
        verdict: { type: 'string', enum: VERDICTS },
        score: { type: 'integer' },
        headline: { type: 'string' },
        summary: { type: 'string' },
        meaning: {
            type: 'object', additionalProperties: false,
            properties: { ok: { type: 'boolean' }, note: { type: 'string' } },
            required: ['ok', 'note'],
        },
        naturalness: {
            type: 'object', additionalProperties: false,
            properties: { rating: { type: 'integer' }, label: { type: 'string' }, note: { type: 'string' } },
            required: ['rating', 'label', 'note'],
        },
        errors: {
            type: 'array',
            items: {
                type: 'object', additionalProperties: false,
                properties: {
                    wrong: { type: 'string' },
                    fix: { type: 'string' },
                    type: { type: 'string', enum: ERROR_TYPES },
                    severity: { type: 'string', enum: ['error', 'style'] },
                    explanation: { type: 'string' },
                },
                required: ['wrong', 'fix', 'type', 'severity', 'explanation'],
            },
        },
        corrected: { type: 'string' },
        natural: { type: 'string' },
        natural_romanization: { type: 'string' },
        alternatives: { type: 'array', items: { type: 'string' } },
        nailed: { type: 'array', items: { type: 'string' } },
    },
    required: ['verdict', 'score', 'headline', 'summary', 'meaning', 'naturalness', 'errors', 'corrected', 'natural', 'natural_romanization', 'alternatives', 'nailed'],
};

const ROMANIZE = { ko: 'Revised Romanization', ja: 'Hepburn romaji', zh: 'pinyin with tone marks', 'zh-TW': 'pinyin with tone marks', ru: 'Latin transliteration', hi: 'Latin transliteration' };

const gradeSystem = ({ language, nativeLanguage, level }) => {
    const target = nameOf(language);
    const native = nameOf(nativeLanguage);
    const roman = ROMANIZE[language];
    return [
        `You are a meticulous, warm ${target} teacher grading a translation exercise. A learner (native language: ${native}, level: ${level}) was shown a ${native} sentence and wrote it in ${target}. Grade what they wrote. Write every explanation in ${native}, short and plain, like a good teacher talking, never like a textbook.`,
        '',
        'How to grade:',
        `- Judge against what the source sentence means, not against one model answer. Any natural, grammatical ${target} sentence that says the same thing is fully correct, even if it uses different words, word order, or drops a pronoun the way natives do. The reference answers are examples only.`,
        '- Politeness: accept any consistent speech level. If the context asks for casual speech and the learner was polite (or the reverse), that is a "style" point, not an error, unless the choice would be rude (casual to a boss, a customer or a stranger). Mixing levels inside one sentence is an error.',
        '- If the answer is mostly in the wrong language, verdict "wrong_language".',
        '- If the input was dictated (speech to text), ignore spacing and punctuation and anything that is plainly a transcription slip of a correct word.',
        '- Do not flag missing final punctuation. Flag spacing only if it changes how the sentence reads.',
        '',
        'Fields:',
        '- verdict: perfect (correct and natural), great (correct, tiny style points only), close (meaning right, 1-2 real mistakes), partial (meaning partly lost or several mistakes), off (meaning wrong), wrong_language.',
        '- score: 0-100. perfect 95-100, great 85-94, close 65-84, partial 35-64, off 0-34.',
        `- headline: 2-4 upbeat words for the result card, in ${native} (e.g. "Nailed it!", "Nearly there!", "Good start").`,
        `- summary: one sentence in ${native} saying what went right and what to fix. No filler.`,
        '- meaning.ok: true if a native reader would understand the intended meaning. meaning.note: one short sentence; if not ok, say what the learner\'s sentence actually means.',
        `- naturalness.rating 1-5 (5 = a native would say exactly this). naturalness.label: one or two words (e.g. "Native", "Natural", "Textbook", "Stiff", "Unnatural"). naturalness.note: one short sentence on how it sounds to a native.`,
        `- errors: every real mistake (severity "error") and the most useful style points (severity "style", max 2), in the order they appear. "wrong" MUST be copied character for character from the learner's answer: the smallest span that contains the mistake (for a particle error, the word plus its particle, e.g. "도서관을"). For something missing, set "wrong" to the word right before where it belongs, and put the word plus the missing piece in "fix". "fix" is the replacement for exactly that span. "explanation": one or two sentences in ${native} on WHY, naming the rule (e.g. which particle and what it marks). Empty array if there is nothing to fix.`,
        `- corrected: the learner's own sentence with only the errors fixed (keep their word choices and style). Same as the answer if there are no "error" items.`,
        `- natural: how a native ${target} speaker would most naturally say the source sentence in this context, at the same politeness level the learner used.`,
        roman ? `- natural_romanization: "natural" in ${roman}.` : '- natural_romanization: always "".',
        `- alternatives: up to 2 other natural, correct ways to say it, different from "natural" and "corrected".`,
        `- nailed: up to 3 short things the learner got right, in ${native}, naming the grammar or word (e.g. "-러 가다 for purpose"). Empty if the answer is off.`,
    ].join('\n');
};

const gradeUser = ({ native, references, answer, input, focus }) => [
    `Source sentence: ${native}`,
    references?.length ? `Reference answers (examples, not the only correct ones):\n${references.map((r) => `- ${r}`).join('\n')}` : '',
    focus?.length ? `This exercise practices: ${focus.join(', ')}` : '',
    `Input method: ${input === 'voice' ? 'dictated (speech to text)' : 'typed'}`,
    `Learner's answer: ${answer}`,
].filter(Boolean).join('\n\n');

// Strip what shouldn't affect an exact match: punctuation, spaces, case.
const normalize = (s) => String(s || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');

const exactMatch = (answer, references = []) => {
    const a = normalize(answer);
    if (!a) return null;
    return references.find((r) => normalize(r) === a) || null;
};

// Pin each error to offsets in the answer. Searches forward from the last
// match so repeated words land on the right occurrence; falls back to a
// search from the start, then to no anchor (the card still shows).
const anchorErrors = (answer, errors = []) => {
    let cursor = 0;
    return errors.map((e, i) => {
        const wrong = String(e.wrong || '');
        let start = wrong ? answer.indexOf(wrong, cursor) : -1;
        if (start < 0 && wrong) start = answer.indexOf(wrong);
        if (start >= 0) cursor = start + wrong.length;
        return { ...e, n: i + 1, start: start >= 0 ? start : null, end: start >= 0 ? start + wrong.length : null };
    });
};

// Overlapping anchors would draw tangled marks; keep the first of each overlap.
const dropOverlaps = (errors) => {
    const taken = [];
    return errors.map((e) => {
        if (e.start == null) return e;
        const clash = taken.some(([s, en]) => e.start < en && s < e.end);
        if (clash) return { ...e, start: null, end: null };
        taken.push([e.start, e.end]);
        return e;
    });
};

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(n) || 0)));

const cleanResult = (raw, answer) => {
    // Number mistakes in reading order, so badge 1 is the first one in the sentence.
    const errors = dropOverlaps(anchorErrors(answer, (raw.errors || []).slice(0, 8)))
        .map((e, i) => ({ ...e, i }))
        .sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity) || a.i - b.i)
        .map(({ i, ...e }, k) => ({ ...e, n: k + 1 }));
    const score = clamp(raw.score, 0, 100);
    return {
        verdict: VERDICTS.includes(raw.verdict) ? raw.verdict : 'close',
        score,
        headline: String(raw.headline || '').slice(0, 60),
        summary: String(raw.summary || '').slice(0, 400),
        meaning: { ok: !!raw.meaning?.ok, note: String(raw.meaning?.note || '').slice(0, 300) },
        naturalness: {
            rating: clamp(raw.naturalness?.rating, 1, 5),
            label: String(raw.naturalness?.label || '').slice(0, 30),
            note: String(raw.naturalness?.note || '').slice(0, 300),
        },
        errors,
        corrected: String(raw.corrected || answer).slice(0, 500),
        natural: String(raw.natural || '').slice(0, 500),
        naturalRomanization: String(raw.natural_romanization || '').slice(0, 600),
        alternatives: (raw.alternatives || []).map((s) => String(s).slice(0, 500)).filter(Boolean).slice(0, 2),
        nailed: (raw.nailed || []).map((s) => String(s).slice(0, 120)).filter(Boolean).slice(0, 3),
    };
};

const perfectResult = (answer, match, nativeLanguage) => ({
    verdict: 'perfect',
    score: 100,
    headline: nativeLanguage === 'en' ? 'Perfect!' : '✓',
    summary: nativeLanguage === 'en' ? 'Word for word what a native speaker would write.' : '',
    meaning: { ok: true, note: '' },
    naturalness: { rating: 5, label: nativeLanguage === 'en' ? 'Native' : '', note: '' },
    errors: [],
    corrected: answer,
    natural: match,
    naturalRomanization: '',
    alternatives: [],
    nailed: [],
    exact: true,
});

const gradeAnswer = async ({ language, nativeLanguage, level = 'beginner', native, references = [], answer, input = 'typed', focus = [] }) => {
    const match = exactMatch(answer, references);
    if (match) return { result: perfectResult(answer, match, nativeLanguage), model: 'exact' };
    const { data, model } = await gradeCall({
        name: 'grade',
        feature: 'composeGrade',
        schema: GRADE_SCHEMA,
        system: gradeSystem({ language, nativeLanguage, level }),
        user: gradeUser({ native, references, answer, input, focus }),
    });
    return { result: cleanResult(data, answer), model };
};

module.exports = { gradeAnswer, normalize, exactMatch, anchorErrors, dropOverlaps, cleanResult, GRADE_SCHEMA, ERROR_TYPES, gradeSystem };
