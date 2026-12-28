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

// Stripe's test cards, as payment methods the API can attach directly. "fail"
// is card 4000 0000 0000 0341: it saves fine but every charge is declined.
const TEST_CARDS = { fail: 'pm_card_chargeCustomerFail', visa: 'pm_card_visa' };

const signedInUser = async (req, res) => {
    if (!stagingToolsOn()) { res.status(404).json({ error: 'Not found' }); return null; }
    const userId = req.session?.user?.userId;
    if (!userId) { res.status(401).json({ error: 'Sign in first' }); return null; }
    const { getDb } = require('../database');
    return getDb().collection('users').findOne({ userId });
};

const saveCard = async (stripe, customer, card) => {
    const pm = await stripe.paymentMethods.attach(TEST_CARDS[card] || TEST_CARDS.visa, { customer });
    await stripe.customers.update(customer, { invoice_settings: { default_payment_method: pm.id } });
    return pm.id;
};

// POST /api/staging/card-trial { card: 'fail' | 'visa' }: the same Plus
// trial Checkout makes, without the Checkout page (for scripted tests from
// places that can't open checkout.stripe.com).
const cardTrial = async (req, res) => {
    const user = await signedInUser(req, res);
    if (!user) return;
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const { getDb } = require('../database');
    const { resolvePrice } = require('../utils/stripeTestPrices');
    const { trialDaysFor } = require('../utils/plusTrial');
    try {
        const customer = await stripe.customers.create({ email: user.email, metadata: { userId: String(user.userId), staging: 'card-trial' } });
        const pm = await saveCard(stripe, customer.id, req.body?.card === 'visa' ? 'visa' : 'fail');
        const price = await resolvePrice(stripe, 'price_1QtBf2Dv6kE7Gatasq6pq1Tc');
        const sub = await stripe.subscriptions.create({ customer: customer.id, items: [{ price }], trial_period_days: trialDaysFor(user), default_payment_method: pm });
        await getDb().collection('users').updateOne({ userId: user.userId }, { $set: {
            tier: 2,
            hasUsedFreeTrial: true,
            'subscription.status': 'active',
            'subscription.startDate': new Date(),
            'subscription.stripeSubscriptionId': sub.id,
            'subscription.customerId': customer.id,
        } });
        res.json({ success: true, subscription: sub.id, status: sub.status });
    } catch (error) {
        console.error('Staging card-trial failed:', error.message);
        res.status(500).json({ error: error.message });
    }
};

// POST /api/staging/set-card { card }: what Stripe's "update card" page does,
// for scripted tests: saves a new card as the customer's default.
const setCard = async (req, res) => {
    const user = await signedInUser(req, res);
    if (!user) return;
    const customer = user.subscription?.customerId;
    if (!customer) return res.status(400).json({ error: 'No Stripe customer on this account' });
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    try {
        res.json({ success: true, paymentMethod: await saveCard(stripe, customer, req.body?.card) });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// POST /api/staging/run-invites: the hourly invite reward run (services/inviteRewards),
// now. Returns what it did, plus the signed-in account's invites.
const runInvites = async (req, res) => {
    const user = await signedInUser(req, res);
    if (!user) return;
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const { getDb } = require('../database');
    const { runInviteRewards } = require('../services/inviteRewards');
    try {
        const db = getDb();
        const counts = await runInviteRewards({ db, stripe });
        const invites = await db.collection('invites')
            .find({ inviterId: user.userId }, { projection: { _id: 0, status: 1, waiting: 1, reason: 1, reward: 1, paidCents: 1 } }).toArray();
        res.json({ success: true, counts, invites });
    } catch (error) {
        console.error('Staging run-invites failed:', error.message);
        res.status(500).json({ error: error.message });
    }
};

module.exports = { deleteMe, endTrial, cardTrial, setCard, runInvites, stagingToolsOn };
