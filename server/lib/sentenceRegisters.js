// "Other ways to say it": the same sentence at each politeness level, so a
// learner sees how it changes for a friend, a stranger or a boss. Korean and
// Japanese only. Made once on request and stored on the sentence as
// analysis.registers: { current, ways: [{ level, label, text, reading, when }] }.

const LEVELS = {
    ko: [
        { level: 'casual', label: 'Casual (반말)', hint: 'banmal, for close friends, younger people and family' },
        { level: 'polite', label: 'Polite (해요체)', hint: 'haeyo-che, the everyday polite style for most adults' },
        { level: 'formal', label: 'Formal (합쇼체)', hint: 'hapsyo-che (-ㅂ니다/-습니다), for work, announcements and strangers in formal settings; add honorific -시- where the subject deserves it' },
    ],
    ja: [
        { level: 'casual', label: 'Casual (タメ口)', hint: 'plain form, for friends and family' },
        { level: 'polite', label: 'Polite (です・ます)', hint: 'desu/masu form, for most adults and strangers' },
        { level: 'formal', label: 'Formal (敬語)', hint: 'keigo: sonkeigo for what others do, kenjougo for what you do, for customers, bosses and formal settings' },
    ],
};

const LANGUAGE_NAMES = { ko: 'Korean', ja: 'Japanese' };

const levelsFor = (language) => LEVELS[String(language || '').slice(0, 2)] || null;

const hasRegisters = (analysis) => Array.isArray(analysis?.registers?.ways) && analysis.registers.ways.length > 1;

const buildRegistersPrompt = (sentence) => {
    const lang = String(sentence.originalLanguage || '').slice(0, 2);
    const levels = levelsFor(lang);
    const original = sentence.text || sentence.analysis?.sentence?.original || '';
    const readingRule = lang === 'ja'
        ? 'the whole sentence in hiragana'
        : 'Revised Romanization of the whole sentence, as it is pronounced';
    return `You are a ${LANGUAGE_NAMES[lang]} teacher. Rewrite this sentence at each politeness level below. Keep the meaning, the words and the tone the same and change only what the level needs (endings, verb forms, honorific words, pronouns, address terms). If a level would sound unnatural for this sentence, still give the most natural version a native speaker would say.

Levels:
${levels.map(l => `- ${l.level}: ${l.hint}`).join('\n')}

For each level give:
- "level": one of ${levels.map(l => `"${l.level}"`).join(', ')}
- "text": the sentence at that level
- "reading": ${readingRule}
- "when": one short sentence in English on who you would say it to (max 14 words)
- "change": what changed from the original, in English (max 12 words), or "" if it is the original

Also give "current": the level the original sentence is in.

Return JSON only: {"current": "...", "ways": [{"level": "...", "text": "...", "reading": "...", "when": "...", "change": "..."}]}

Sentence: ${original}
Translation: ${sentence.analysis?.sentence?.translation || ''}`;
};

const clean = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);

// One way per known level, in level order; null when fewer than two are usable.
const parseRegistersResponse = (parsed, language) => {
    const levels = levelsFor(language);
    // Some replies split the object into an array of its parts.
    if (Array.isArray(parsed)) parsed = Object.assign({}, ...parsed.filter(x => x && typeof x === 'object'));
    if (!levels || !parsed || !Array.isArray(parsed.ways)) return null;
    const ways = levels.map((l) => {
        const w = parsed.ways.find(x => String(x?.level || '').toLowerCase() === l.level);
        if (!w || !clean(w.text, 300)) return null;
        return {
            level: l.level,
            label: l.label,
            text: clean(w.text, 300),
            reading: clean(w.reading, 400),
            when: clean(w.when, 140),
            change: clean(w.change, 120),
        };
    }).filter(Boolean);
    if (ways.length < 2) return null;
    const current = ways.some(w => w.level === parsed.current) ? parsed.current : null;
    return { current, ways };
};

const createSentenceRegisters = ({ generate, getDb }) => {
    const pending = new Map();

    const registersFor = async (sentence) => {
        if (hasRegisters(sentence.analysis)) return sentence.analysis.registers;
        if (!levelsFor(sentence.originalLanguage)) return null;
        const key = String(sentence.sentenceId);
        if (pending.has(key)) return pending.get(key);
        const job = (async () => {
            const registers = parseRegistersResponse(await generate(buildRegistersPrompt(sentence)), sentence.originalLanguage);
            if (!registers) throw new Error('Registers did not parse');
            await getDb().collection('sentences').updateOne(
                { sentenceId: sentence.sentenceId },
                { $set: { 'analysis.registers': registers } },
            );
            return registers;
        })().finally(() => pending.delete(key));
        pending.set(key, job);
        return job;
    };

    return { registersFor };
};

module.exports = { buildRegistersPrompt, parseRegistersResponse, createSentenceRegisters, hasRegisters, levelsFor };
