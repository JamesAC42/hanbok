const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { getDb } = require('../database');
const { fixCardUrl, retryPayment } = require('../utils/fixCard');

const SITE = (process.env.FRONTEND_URL || 'https://hanbokstudy.com').replace(/\/$/, '');

const loadUser = (req) => getDb().collection('users').findOne({ userId: req.session.user.userId });

// POST /api/subscription/fix-card: a Stripe page to change the card, for a
// payer whose last charge failed. Comes back to /profile?card=updated.
const open = async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    try {
        const user = await loadUser(req);
        const result = await fixCardUrl(stripe, user, `${SITE}/profile?card=updated`);
        if (!result.ok) return res.status(400).json({ success: false, error: 'There is no subscription on this account.' });
        console.log(`Fix card: user ${user.userId} opened the card page (subscription ${result.status})`);
        res.json({ success: true, url: result.url });
    } catch (error) {
        console.error('Fix card error:', error?.message);
        res.status(500).json({ success: false, error: 'We could not open the card page. Please try again.' });
    }
};

// POST /api/subscription/retry-payment: pay the open invoice with the new card.
// Plus comes back through the webhook (customer.subscription.updated -> active).
const retry = async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    try {
        const user = await loadUser(req);
        const result = await retryPayment(stripe, user);
        console.log(`Retry payment for user ${user?.userId}: ${result.status}`);
        res.json({ success: result.ok, status: result.status });
    } catch (error) {
        console.error('Retry payment error:', error?.message);
        res.status(500).json({ success: false, status: 'error' });
    }
};

module.exports = { open, retry };
