const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { checkoutResult } = require('../utils/checkoutResult');

// GET /api/checkout-result?session_id=cs_...
// The success page reads this to send the real amount with Purchase.
module.exports = async (req, res) => {
    const id = String(req.query.session_id || '');
    if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return res.status(400).json({ success: false });
    try {
        const session = await stripe.checkout.sessions.retrieve(id);
        const result = checkoutResult(session, req.session.user.userId);
        if (!result) return res.status(404).json({ success: false });
        res.set('Cache-Control', 'private, no-store');
        res.json({ success: true, ...result });
    } catch (e) {
        console.error('checkout-result error:', e.message);
        res.status(404).json({ success: false });
    }
};
