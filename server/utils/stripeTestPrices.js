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
    price_1UiMdCDv6kE7Gata0tHqutOu: { name: 'Hanbok Lifetime Plus', amount: 19900 },
};

const isTestMode = (key = process.env.STRIPE_SECRET_KEY) => typeof key === 'string' && key.startsWith('sk_test_');

// New-buyer Plus prices (NEW_PLUS_PRICES=true in the flags): Plus checkouts
// sell these instead of the old $10 / $99 prices. Current subscribers keep the
// price they have. Each one is found by its lookup_key, or made once on the
// same Stripe product as the old price, so turning it on needs no dashboard
// step. The site still sends the old IDs, and fulfilment and webhooks map the
// new prices back to them (livePriceId), so nothing downstream changes.
const NEW_PLUS = {
    price_1QtBf2Dv6kE7Gatasq6pq1Tc: { lookupKey: 'hanbok_plus_monthly_999', amount: 999, interval: 'month', nickname: 'Hanbok Plus $9.99' },
    price_1RjhBODv6kE7GatajkAfu5cB: { lookupKey: 'hanbok_plus_yearly_6999', amount: 6999, interval: 'year', nickname: 'Hanbok Plus yearly $69.99' },
};
const OLD_ID_BY_LOOKUP = Object.fromEntries(Object.entries(NEW_PLUS).map(([id, spec]) => [spec.lookupKey, id]));

const newPlusOn = (env = process.env) => env.NEW_PLUS_PRICES === 'true';

const cache = new Map();

const findByLookup = async (stripe, lookupKey) => {
    const found = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    return found.data[0]?.id || null;
};

const standIn = async (stripe, priceId, testMode) => {
    const spec = TEST_STAND_INS[priceId];
    if (!testMode || !spec) return priceId;
    if (cache.has(priceId)) return cache.get(priceId);
    let id = await findByLookup(stripe, priceId);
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

// The new Plus price for an old Plus price ID, made on the same product.
const newPlusPrice = async (stripe, priceId, baseId) => {
    const spec = NEW_PLUS[priceId];
    const key = `${spec.lookupKey}:${baseId}`;
    if (cache.has(key)) return cache.get(key);
    let id = await findByLookup(stripe, spec.lookupKey);
    if (!id) {
        const base = await stripe.prices.retrieve(baseId);
        try {
            const created = await stripe.prices.create({
                currency: 'usd',
                unit_amount: spec.amount,
                recurring: { interval: spec.interval },
                product: typeof base.product === 'string' ? base.product : base.product.id,
                lookup_key: spec.lookupKey,
                nickname: spec.nickname,
            });
            id = created.id;
        } catch (error) {
            // Another server made it first: the lookup_key is taken, so use that one.
            id = await findByLookup(stripe, spec.lookupKey);
            if (!id) throw error;
        }
    }
    cache.set(key, id);
    return id;
};

// The Stripe price a checkout should charge for the price ID the site sent.
const resolvePrice = async (stripe, priceId, { testMode = isTestMode(), newPlus = newPlusOn() } = {}) => {
    const baseId = await standIn(stripe, priceId, testMode);
    if (newPlus && NEW_PLUS[priceId]) return newPlusPrice(stripe, priceId, baseId);
    return baseId;
};

// The live ID a Stripe price stands for (a test stand-in or a new Plus price):
// webhooks and the admin map plans by these IDs.
const livePriceId = (price) => {
    const key = price?.lookup_key;
    if (key && OLD_ID_BY_LOOKUP[key]) return OLD_ID_BY_LOOKUP[key];
    if (key && TEST_STAND_INS[key]) return key;
    return price?.id;
};

const clearPriceCache = () => cache.clear();

module.exports = { clearPriceCache, resolvePrice, livePriceId, isTestMode, newPlusOn, TEST_STAND_INS, NEW_PLUS };
