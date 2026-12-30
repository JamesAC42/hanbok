const { getDb } = require('../../database');
const { findSentenceByKey } = require('../../lib/sentenceKeys');
const { createSentenceChunks } = require('../../lib/sentenceChunks');

let service = null;
const chunksService = () => {
    if (!service) {
        const generateResponse = require('../../llm/generateResponse');
        service = createSentenceChunks({
            getDb,
            generate: (prompt) => generateResponse(prompt, 'gemini', { deadlineMs: 20000, attemptMs: 8000, feature: 'sentenceMap' }),
        });
    }
    return service;
};

// GET /api/analysis/chunks?sentence=<publicId or id>
// The sentence map for an analysis made before maps existed. Free for anyone
// who can open the sentence; made once and kept.
const getSentenceChunks = async (req, res) => {
    try {
        const db = getDb();
        const userId = req.session?.user?.userId ?? null;
        const sentence = await findSentenceByKey(db, req.query.sentence, { userId });
        if (!sentence?.analysis) return res.status(404).json({ success: false, error: 'Sentence not found' });
        const chunks = await chunksService().chunksFor(sentence);
        res.set('Cache-Control', 'private, max-age=86400');
        return res.json({ success: true, chunks });
    } catch (error) {
        console.error('Sentence chunks failed:', error.message);
        return res.status(502).json({ success: false, error: 'Could not make the sentence map' });
    }
};

module.exports = { getSentenceChunks };
