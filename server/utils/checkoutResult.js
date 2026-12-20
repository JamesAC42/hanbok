// What a finished Stripe Checkout session was worth, for the ad pixels'
// Purchase event. Kept free of the Stripe client so it can be tested
// without a key.
//
// Returns null when the session is not this user's or not finished.
// A card trial (subscription, $0 or the $1 trial charged today) is reported as a trial,
// so ad platforms don't count it as a purchase worth $0.
const checkoutResult = (session, userId) => {
    if (!session || userId == null) return null;
    if (String(session.client_reference_id) !== String(userId)) return null;
    if (session.status !== 'complete') return null;
    const cents = Number(session.amount_total) || 0;
    return {
        value: Math.round(cents) / 100,
        currency: String(session.currency || 'usd').toUpperCase(),
        // The $1 trial (metadata.paidTrial) is still a trial start, not a sale.
        trial: session.mode === 'subscription' && (cents === 0 || !!session.metadata?.paidTrial),
    };
};

module.exports = { checkoutResult };
