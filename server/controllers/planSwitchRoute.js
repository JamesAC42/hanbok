const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { getDb } = require('../database');
const { previewSwitch, switchPlan, REASON_MESSAGES } = require('../utils/planSwitch');

// POST /api/subscription/switch-preview { priceId }: what switching would cost.
// POST /api/subscription/switch { priceId }: moves the live subscription to it.
// Used when checkout answers 409 has_subscription (utils/planSwitch).
const handler = (action) => async (req, res) => {
    const priceId = typeof req.body?.priceId === 'string' ? req.body.priceId : '';
    try {
        const user = await getDb().collection('users').findOne({ userId: req.session.user.userId });
        const result = await action(stripe, user, priceId);
        res.set('Cache-Control', 'private, no-store');
        if (!result.ok) return res.status(400).json({ success: false, reason: result.reason, error: REASON_MESSAGES[result.reason] });
        if (action === switchPlan) console.log(`Plan switch for user ${user.userId}: ${result.from.plan} ${result.from.interval} -> ${result.to.plan} ${result.to.interval}`);
        res.json({ success: true, ...result });
    } catch (error) {
        // A declined card on the switch charge leaves the old plan in place.
        const declined = error?.type === 'StripeCardError' || error?.code === 'card_declined';
        console.error('Plan switch error:', error?.message);
        res.status(declined ? 402 : 500).json({
            success: false,
            error: declined ? 'Your card was declined, so nothing changed. Update it in Manage subscription on your profile.' : 'Something went wrong, and nothing changed. Please try again.',
        });
    }
};

module.exports = { preview: handler(previewSwitch), change: handler(switchPlan) };
