// The admin "Android testers" card (Surveys tab): who to email about the
// Google Play closed test, with a copy-for-BCC list. Logic in lib/androidTesters.js.
const { getDb } = require('../../database');
const ADMIN_EMAILS = require('../../lib/adminEmails');
const { findAndroidTesters } = require('../../lib/androidTesters');
const { getStripe } = require('./revenue');

// GET /api/admin/android-testers?days=30
const getAndroidTesters = async (req, res) => {
    try {
        const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 7), 90);
        const result = await findAndroidTesters(getDb(), { stripe: getStripe(), days, adminEmails: ADMIN_EMAILS });
        res.json({ success: true, cachedAt: new Date(), ...result });
    } catch (error) {
        console.error('Admin android testers failed:', error);
        res.status(500).json({ success: false, error: 'Could not load the tester list' });
    }
};

module.exports = { getAndroidTesters };
