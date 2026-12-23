// The admin "Play app testers" card (Surveys tab): who has opened the Google
// Play test app and who has kept it 14 days. Logic in lib/playTesters.js.
const { getDb } = require('../../database');
const ADMIN_EMAILS = require('../../lib/adminEmails');
const { findPlayTesters } = require('../../lib/playTesters');

// GET /api/admin/play-testers
const getPlayTesters = async (req, res) => {
    try {
        const result = await findPlayTesters(getDb(), { adminEmails: ADMIN_EMAILS });
        res.json({ success: true, cachedAt: new Date(), ...result });
    } catch (error) {
        console.error('Admin play testers failed:', error);
        res.status(500).json({ success: false, error: 'Could not load the Play tester list' });
    }
};

module.exports = { getPlayTesters };
