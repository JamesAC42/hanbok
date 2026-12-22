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

// POST /api/staging/end-trial: ends the signed-in account's card trial now, so
// Stripe charges the card at once (use 4000 0000 0000 0341 to see the charge
// fail). Staging has no test webhook, so this also writes the result to the
// account the way the webhook would: past_due pauses Plus (tier 0).
const endTrial = async (req, res) => {
    if (!stagingToolsOn()) return res.status(404).json({ error: 'Not found' });
    const userId = req.session?.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Sign in first' });
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const { getDb } = require('../database');
    const db = getDb();
    const user = await db.collection('users').findOne({ userId });
    const subId = user?.subscription?.stripeSubscriptionId;
    if (!subId) return res.status(400).json({ error: 'No subscription on this account' });
    try {
        let sub = await stripe.subscriptions.update(subId, { trial_end: 'now', proration_behavior: 'none' });
        for (let i = 0; i < 5 && !['past_due', 'active', 'unpaid', 'canceled'].includes(sub.status); i++) {
            await new Promise((r) => setTimeout(r, 1000));
            sub = await stripe.subscriptions.retrieve(subId);
        }
        const set = { 'subscription.status': sub.status };
        if (sub.status === 'past_due') {
            Object.assign(set, { tier: 0, maxSavedSentences: 30, maxSavedWords: 60, remainingAudioGenerations: 10, 'subscription.endDate': new Date() });
        }
        await db.collection('users').updateOne({ userId }, { $set: set });
        console.log(`Staging: ended trial for ${userId}, subscription ${subId} is ${sub.status}`);
        res.json({ success: true, status: sub.status });
    } catch (error) {
        console.error('Staging end-trial failed:', error.message);
        res.status(500).json({ error: error.message });
    }
};

module.exports = { deleteMe, endTrial, stagingToolsOn };
