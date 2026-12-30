const { getDb } = require('../../database');
const { findSentenceByKey } = require('../../lib/sentenceKeys');
const { createSentenceRegisters, levelsFor } = require('../../lib/sentenceRegisters');

let service = null;
const registersService = () => {
    if (!service) {
        const generateResponse = require('../../llm/generateResponse');
        service = createSentenceRegisters({
            getDb,
            generate: (prompt) => generateResponse(prompt, 'geminiThinking', { deadlineMs: 25000, attemptMs: 12000, feature: 'registers' }),
        });
    }
    return service;
};

// GET /api/analysis/registers?sentence=<publicId or id>
// The sentence at each politeness level (Korean, Japanese). Made once and
// kept. Everyone gets the data; the page shows free learners one level and
// locks the rest.
const getSentenceRegisters = async (req, res) => {
    try {
        const db = getDb();
        const userId = req.session?.user?.userId ?? null;
        const sentence = await findSentenceByKey(db, req.query.sentence, { userId });
        if (!sentence?.analysis) return res.status(404).json({ success: false, error: 'Sentence not found' });
        if (!levelsFor(sentence.originalLanguage)) return res.status(400).json({ success: false, error: 'Not available for this language' });
        const registers = await registersService().registersFor(sentence);
        res.set('Cache-Control', 'private, max-age=86400');
        return res.json({ success: true, registers });
    } catch (error) {
        console.error('Sentence registers failed:', error.message);
        return res.status(502).json({ success: false, error: 'Could not make the other ways to say it' });
    }
};

module.exports = { getSentenceRegisters };
