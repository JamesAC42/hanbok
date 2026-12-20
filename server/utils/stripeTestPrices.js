// Staging runs Stripe in test mode, where the live price IDs the site uses
// (app/src/lib/checkout.js) don't exist, so every checkout there failed with a
// 500. In test mode each live price is stood in for by a test price with the
// same amount, made once and found again by its lookup_key (= the live ID).
// Live mode is untouched: resolvePrice returns the ID it was given.
const TEST_STAND_INS = {
    price_1R94kODv6kE7Gata9Zwzvvom: { name: 'Hanbok Basic', amount: 400, interval: 'month' },
    price_1Rjh9EDv6kE7GataEdXl4ICx: { name: 'Hanbok Basic (yearly)', amount: 4000, interval: 'year' },
    price_1QtBf2Dv6kE7Gatasq6pq1Tc: { name: 'Hanbok Plus', amount: 1000, interval: 'month' },
    price_1RjhBODv6kE7GatajkAfu5cB: { name: 'Hanbok Plus (yearly)', amount: 9900, interval: 'year' },
    price_1R5e8hDv6kE7Gata5CKPAu0Z: { name: '100 extra breakdowns', amount: 100 },
};

const isTestMode = (key = process.env.STRIPE_SECRET_KEY) => typeof key === 'string' && key.startsWith('sk_test_');

const cache = new Map();

const resolvePrice = async (stripe, priceId, { testMode = isTestMode() } = {}) => {
    const spec = TEST_STAND_INS[priceId];
    if (!testMode || !spec) return priceId;
    if (cache.has(priceId)) return cache.get(priceId);
    const found = await stripe.prices.list({ lookup_keys: [priceId], active: true, limit: 1 });
    let id = found.data[0]?.id;
    if (!id) {
        const created = await stripe.prices.create({
            currency: 'usd',
            unit_amount: spec.amount,
            ...(spec.interval && { recurring: { interval: spec.interval } }),
            product_data: { name: spec.name },
            lookup_key: priceId,
        });
        id = created.id;
    }
    cache.set(priceId, id);
    return id;
};

// The live ID a (possibly test) Stripe price stands for: webhooks map tiers by live ID.
const livePriceId = (price) => (price?.lookup_key && TEST_STAND_INS[price.lookup_key] ? price.lookup_key : price?.id);

module.exports = { resolvePrice, livePriceId, isTestMode, TEST_STAND_INS };
