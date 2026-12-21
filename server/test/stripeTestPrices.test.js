const test = require('node:test');
const assert = require('node:assert');
const { resolvePrice, livePriceId, isTestMode, newPlusOn, clearPriceCache } = require('../utils/stripeTestPrices');

const PLUS = 'price_1QtBf2Dv6kE7Gatasq6pq1Tc';
const fakeStripe = (existing = []) => {
    const calls = { list: 0, create: [] };
    return {
        calls,
        prices: {
            list: async ({ lookup_keys }) => { calls.list += 1; return { data: existing.filter((p) => lookup_keys.includes(p.lookup_key)) }; },
            create: async (args) => { calls.create.push(args); return { id: 'price_test_new', ...args }; },
            retrieve: async (id) => ({ id, product: 'prod_plus' }),
        },
    };
};

test('live mode keeps the live price ID', async () => {
    const stripe = fakeStripe();
    assert.strictEqual(await resolvePrice(stripe, PLUS, { testMode: false }), PLUS);
    assert.strictEqual(stripe.calls.list, 0);
});

test('test mode makes a stand-in once, then reuses it', async () => {
    const stripe = fakeStripe();
    const id = await resolvePrice(stripe, 'price_1RjhBODv6kE7GatajkAfu5cB', { testMode: true });
    assert.strictEqual(id, 'price_test_new');
    assert.deepStrictEqual(stripe.calls.create[0].recurring, { interval: 'year' });
    assert.strictEqual(stripe.calls.create[0].unit_amount, 9900);
    assert.strictEqual(stripe.calls.create[0].lookup_key, 'price_1RjhBODv6kE7GatajkAfu5cB');
    await resolvePrice(stripe, 'price_1RjhBODv6kE7GatajkAfu5cB', { testMode: true });
    assert.strictEqual(stripe.calls.list, 1);
});

test('test mode finds an existing stand-in by lookup key', async () => {
    const stripe = fakeStripe([{ id: 'price_test_plus', lookup_key: PLUS }]);
    assert.strictEqual(await resolvePrice(stripe, PLUS, { testMode: true }), 'price_test_plus');
    assert.strictEqual(stripe.calls.create.length, 0);
});

test('unknown prices pass through, and webhooks map stand-ins back', async () => {
    assert.strictEqual(await resolvePrice(fakeStripe(), 'price_lifetime_test', { testMode: true }), 'price_lifetime_test');
    assert.strictEqual(livePriceId({ id: 'price_test_plus', lookup_key: PLUS }), PLUS);
    assert.strictEqual(livePriceId({ id: PLUS, lookup_key: null }), PLUS);
    assert.strictEqual(isTestMode('sk_test_x'), true);
    assert.strictEqual(isTestMode('sk_live_x'), false);
});

test('staging tools only run with the flag and a test Stripe key', () => {
    const { stagingToolsOn } = require('../controllers/stagingTools');
    assert.strictEqual(stagingToolsOn({ STAGING_TOOLS: 'true', STRIPE_SECRET_KEY: 'sk_test_x' }), true);
    assert.strictEqual(stagingToolsOn({ STAGING_TOOLS: 'true', STRIPE_SECRET_KEY: 'sk_live_x' }), false);
    assert.strictEqual(stagingToolsOn({ STRIPE_SECRET_KEY: 'sk_test_x' }), false);
});

const PLUS_YEARLY = 'price_1RjhBODv6kE7GatajkAfu5cB';

test('new Plus prices: made once on the old price\'s product, live mode', async () => {
    clearPriceCache();
    const stripe = fakeStripe();
    const id = await resolvePrice(stripe, PLUS, { testMode: false, newPlus: true });
    assert.strictEqual(id, 'price_test_new');
    const made = stripe.calls.create[0];
    assert.strictEqual(made.unit_amount, 999);
    assert.deepStrictEqual(made.recurring, { interval: 'month' });
    assert.strictEqual(made.product, 'prod_plus');
    assert.strictEqual(made.lookup_key, 'hanbok_plus_monthly_999');
    await resolvePrice(stripe, PLUS, { testMode: false, newPlus: true });
    assert.strictEqual(stripe.calls.create.length, 1);
});

test('new Plus prices: an existing yearly $69.99 price is reused', async () => {
    clearPriceCache();
    const stripe = fakeStripe([{ id: 'price_plus_6999', lookup_key: 'hanbok_plus_yearly_6999' }]);
    assert.strictEqual(await resolvePrice(stripe, PLUS_YEARLY, { testMode: false, newPlus: true }), 'price_plus_6999');
    assert.strictEqual(stripe.calls.create.length, 0);
});

test('new Plus prices leave Basic and lifetime alone, and are off by default', async () => {
    clearPriceCache();
    const basic = 'price_1R94kODv6kE7Gata9Zwzvvom';
    assert.strictEqual(await resolvePrice(fakeStripe(), basic, { testMode: false, newPlus: true }), basic);
    assert.strictEqual(await resolvePrice(fakeStripe(), PLUS, { testMode: false, newPlus: false }), PLUS);
    assert.strictEqual(newPlusOn({}), false);
    assert.strictEqual(newPlusOn({ NEW_PLUS_PRICES: 'true' }), true);
});

test('new Plus prices map back to the old IDs for webhooks and the admin', () => {
    assert.strictEqual(livePriceId({ id: 'price_x', lookup_key: 'hanbok_plus_monthly_999' }), PLUS);
    assert.strictEqual(livePriceId({ id: 'price_y', lookup_key: 'hanbok_plus_yearly_6999' }), PLUS_YEARLY);
});
