// Staging-only helpers for testing sign-up and checkout again and again.
// Off (404) unless STAGING_TOOLS=true (config/flags.staging.env only) AND
// Stripe is in test mode, so it can never run on the live site.

const { isTestMode } = require('../utils/stripeTestPrices');

const stagingToolsOn = (env = process.env) => env.STAGING_TOOLS === 'true' && isTestMode(env.STRIPE_SECRET_KEY);

// POST /api/staging/delete-me: deletes the signed-in account so its email
// (or Google account) can sign up again as a brand-new user.
const deleteMe = async (req, res) => {
    if (!stagingToolsOn()) return res.status(404).json({ error: 'Not found' });
    const userId = req.session?.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Sign in first' });
    const { getDb } = require('../database');
    const result = await getDb().collection('users').deleteOne({ userId });
    console.log(`Staging: deleted test account ${userId} (${result.deletedCount})`);
    req.session.destroy(() => res.json({ success: true, deleted: result.deletedCount }));
};

module.exports = { deleteMe, stagingToolsOn };
