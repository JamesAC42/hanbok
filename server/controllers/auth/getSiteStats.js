const { getDb } = require('../../database');

// Site-wide counts for the home page's social-proof block. Estimated counts
// come from collection metadata, so this doesn't scan every sentence on each
// call.
const getSiteStats = async (req, res) => {
    try {
        const db = getDb();
        
        const [sentenceCount, wordCount, userCount] = await Promise.all([
            db.collection('sentences').estimatedDocumentCount(),
            db.collection('words').estimatedDocumentCount(),
            db.collection('users').estimatedDocumentCount()
        ]);

        // The request may already have been answered (the 5-minute request
        // timeout in index.js) while the database was slow. Replying again
        // throws, and on Dec 28 2026 that error took the whole API down.
        if (res.headersSent) return;
        res.json({
            success: true,
            stats: {
                totalSentences: sentenceCount,
                totalWords: wordCount,
                totalUsers: userCount
            }
        });

    } catch (error) {
        console.error('Error fetching site stats:', error);
        if (res.headersSent) return;
        res.status(500).json({
            success: false,
            error: 'Failed to fetch site statistics'
        });
    }
};

module.exports = getSiteStats;
