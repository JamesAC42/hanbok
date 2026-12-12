// Sentence-map chunks for analyses made before the prompt asked for them
// (every Japanese sentence before Dec 12 2026, older Korean ones, and the
// other languages, whose prompts still don't). Made once on request and stored
// on the sentence as analysis.chunks, the same shape the analysis prompt returns.

const SupportedLanguages = require('../supported_languages');

const MAX_CHUNKS = 12;

const wordsOf = (analysis) => (Array.isArray(analysis?.components) ? analysis.components : [])
    .map((c, index) => ({ index, text: String(c?.text || '').trim(), meaning: String(c?.meaning || c?.translation || '').slice(0, 80), type: c?.type }))
    .filter(w => w.text && w.type !== 'punctuation');

const hasChunks = (analysis) => Array.isArray(analysis?.chunks) && analysis.chunks.length > 0;

const buildChunksPrompt = (sentence) => {
    const from = SupportedLanguages[sentence.originalLanguage] || 'Korean';
    const into = SupportedLanguages[sentence.translationLanguage] || 'English';
    const words = wordsOf(sentence.analysis);
    return `Group the words of this ${from} sentence into the phrases a native speaker hears: a time phrase, the topic or subject with its particle, the object with its modifiers and particle, the main verb with its auxiliaries and sentence endings. Every word index belongs to exactly one chunk, chunks follow sentence order, and a single word can be its own chunk.

For each chunk give "role": a 1-3 word label in ${into} for its job (e.g. When, Where, Who, What, How, Why, Topic, Condition, Describes, Main verb), and "gloss": what the chunk means, in ${into}.

Return JSON only: {"chunks": [{"components": ["0", "1"], "role": "...", "gloss": "..."}]}

Sentence: ${sentence.text || sentence.analysis?.sentence?.original || ''}
Translation: ${sentence.analysis?.sentence?.translation || ''}

Words (index: word - meaning):
${words.map(w => `${w.index}: ${w.text}${w.meaning ? ` - ${w.meaning}` : ''}`).join('\n')}`;
};

// Keep only well-formed chunks whose indexes are real words; null when nothing usable.
const parseChunksResponse = (parsed, analysis) => {
    const list = Array.isArray(parsed) ? parsed : parsed?.chunks;
    if (!Array.isArray(list)) return null;
    const valid = new Set(wordsOf(analysis).map(w => w.index));
    const out = list.slice(0, MAX_CHUNKS).map((c) => ({
        components: (Array.isArray(c?.components) ? c.components : [])
            .map(n => parseInt(n, 10))
            .filter(n => valid.has(n))
            .map(String),
        role: String(c?.role || '').trim().slice(0, 40),
        gloss: String(c?.gloss || '').trim().slice(0, 300),
    })).filter(c => c.components.length);
    return out.length >= 2 ? out : null;
};

const createSentenceChunks = ({ generate, getDb }) => {
    const pending = new Map();

    const chunksFor = async (sentence) => {
        if (hasChunks(sentence.analysis)) return sentence.analysis.chunks;
        if (wordsOf(sentence.analysis).length < 2) return [];
        const key = String(sentence.sentenceId);
        if (pending.has(key)) return pending.get(key);
        const job = (async () => {
            const chunks = parseChunksResponse(await generate(buildChunksPrompt(sentence)), sentence.analysis);
            if (!chunks) throw new Error('Chunks did not match the sentence');
            await getDb().collection('sentences').updateOne(
                { sentenceId: sentence.sentenceId },
                { $set: { 'analysis.chunks': chunks } },
            );
            return chunks;
        })().finally(() => pending.delete(key));
        pending.set(key, job);
        return job;
    };

    return { chunksFor };
};

module.exports = { buildChunksPrompt, parseChunksResponse, createSentenceChunks, hasChunks };
