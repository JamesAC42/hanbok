const test = require('node:test');
const assert = require('node:assert');
process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
const { liveSubscriptionFor, previewSwitch, switchPlan } = require('../utils/planSwitch');
const { duplicateSubscriptions } = require('../utils/duplicateSubscriptions');
const { clearPriceCache } = require('../utils/stripeTestPrices');

const PLUS_M = 'price_1QtBf2Dv6kE7Gatasq6pq1Tc';
const PLUS_Y = 'price_1RjhBODv6kE7GatajkAfu5cB';
const BASIC_M = 'price_1R94kODv6kE7Gata9Zwzvvom';

const sub = (over = {}) => ({
    id: 'sub_1', status: 'active', customer: 'cus_1', cancel_at_period_end: false, metadata: {},
    items: { data: [{ id: 'si_1', price: { id: PLUS_M, unit_amount: 1000, recurring: { interval: 'month' } } }] },
    ...over,
});

const fakeStripe = (current, { missing = false, declined = false } = {}) => {
    const calls = { update: [], preview: [] };
    return {
        calls,
        subscriptions: {
            retrieve: async () => {
                if (missing) { const e = new Error('No such subscription'); e.code = 'resource_missing'; throw e; }
                return current;
            },
            update: async (id, args) => {
                if (declined) { const e = new Error('declined'); e.type = 'StripeCardError'; throw e; }
                calls.update.push({ id, args });
                return { id, status: 'active', items: { data: [{ price: { id: args.items[0].price, unit_amount: 6999, recurring: { interval: 'year' }, lookup_key: 'hanbok_plus_yearly_6999' } }] } };
            },
        },
        invoices: { createPreview: async (args) => { calls.preview.push(args); return { amount_due: 6199 }; } },
        prices: {
            list: async ({ lookup_keys }) => ({ data: [{ id: `price_new_${lookup_keys[0]}` }] }),
            retrieve: async (id) => ({ id, unit_amount: 6999, recurring: { interval: 'year' }, lookup_key: 'hanbok_plus_yearly_6999', product: 'prod_plus' }),
        },
    };
};

const payer = { userId: 7, subscription: { stripeSubscriptionId: 'sub_1' } };

test.beforeEach(() => { clearPriceCache(); process.env.NEW_PLUS_PRICES = 'true'; delete process.env.STRIPE_SECRET_KEY; });

test('a live subscription is found; none, cancelled or missing is not', async () => {
    assert.ok(await liveSubscriptionFor(fakeStripe(sub()), payer));
    assert.ok(await liveSubscriptionFor(fakeStripe(sub({ status: 'trialing' })), payer));
    assert.strictEqual(await liveSubscriptionFor(fakeStripe(sub({ status: 'canceled' })), payer), null);
    assert.strictEqual(await liveSubscriptionFor(fakeStripe(sub(), { missing: true }), payer), null);
    assert.strictEqual(await liveSubscriptionFor(fakeStripe(sub()), { userId: 1 }), null);
});

test('monthly Plus to yearly: preview charges the prorated difference today', async () => {
    const stripe = fakeStripe(sub());
    const preview = await previewSwitch(stripe, payer, PLUS_Y);
    assert.strictEqual(preview.ok, true);
    assert.strictEqual(preview.dueToday, 6199);
    assert.deepStrictEqual(preview.to, { plan: 'Plus', interval: 'year', amount: 6999 });
    assert.strictEqual(stripe.calls.preview[0].subscription_details.proration_behavior, 'always_invoice');
    assert.strictEqual(stripe.calls.preview[0].subscription_details.items[0].price, 'price_new_hanbok_plus_yearly_6999');
});

test('switching updates the same subscription, stops a pending cancel, and fails safe', async () => {
    const stripe = fakeStripe(sub({ cancel_at_period_end: true }));
    const result = await switchPlan(stripe, payer, PLUS_Y);
    assert.strictEqual(result.ok, true);
    const { id, args } = stripe.calls.update[0];
    assert.strictEqual(id, 'sub_1');
    assert.strictEqual(args.items[0].id, 'si_1');
    assert.strictEqual(args.cancel_at_period_end, false);
    assert.strictEqual(args.payment_behavior, 'error_if_incomplete');
    assert.strictEqual(args.metadata.switchedFrom, PLUS_M);
});

test('during a trial nothing is charged now', async () => {
    const stripe = fakeStripe(sub({ status: 'trialing', trial_end: 1900000000 }));
    const preview = await previewSwitch(stripe, payer, PLUS_Y);
    assert.strictEqual(preview.dueToday, 0);
    assert.strictEqual(preview.trialing, true);
    assert.strictEqual(stripe.calls.preview.length, 0);
    await switchPlan(stripe, payer, PLUS_Y);
    assert.strictEqual(stripe.calls.update[0].args.proration_behavior, 'none');
});

test('refuses the same plan, unknown prices, failing payments and no subscription', async () => {
    assert.strictEqual((await switchPlan(fakeStripe(sub()), payer, PLUS_M)).reason, 'same');
    assert.strictEqual((await switchPlan(fakeStripe(sub()), payer, 'price_other')).reason, 'unknown');
    assert.strictEqual((await switchPlan(fakeStripe(sub({ status: 'past_due' })), payer, PLUS_Y)).reason, 'past_due');
    assert.strictEqual((await switchPlan(fakeStripe(sub({ status: 'canceled' })), payer, PLUS_Y)).reason, 'none');
    // Basic monthly to Plus monthly is an upgrade on the same subscription
    const basic = sub({ items: { data: [{ id: 'si_b', price: { id: BASIC_M, unit_amount: 400, recurring: { interval: 'month' } } }] } });
    assert.strictEqual((await switchPlan(fakeStripe(basic), payer, PLUS_M)).ok, true);
});

test('a declined card throws, so nothing changes', async () => {
    await assert.rejects(() => switchPlan(fakeStripe(sub(), { declined: true }), payer, PLUS_Y));
});

test('duplicate subscriptions are counted per person by email', () => {
    const live = [
        { id: 'a', customer: { id: 'cus_1', email: 'A@x.com' } },
        { id: 'b', customer: { id: 'cus_2', email: 'a@x.com' } },
        { id: 'c', customer: { id: 'cus_3', email: 'b@x.com' } },
        { id: 'd', customer: 'cus_4' },
        { id: 'e', customer: 'cus_4' },
        { id: 'f', customer: 'cus_4' },
    ];
    assert.deepStrictEqual(duplicateSubscriptions(live), { people: 2, extra: 3 });
});

test('two customers with different emails count as one person when one Hanbok account bought both', () => {
    const live = [
        { id: 'a', customer: { id: 'cus_1', email: 'home@x.com' } },
        { id: 'b', customer: { id: 'cus_2', email: 'work@y.com' } },
        { id: 'c', customer: { id: 'cus_3', email: 'other@z.com' } },
    ];
    assert.deepStrictEqual(duplicateSubscriptions(live), { people: 0, extra: 0 });
    assert.deepStrictEqual(duplicateSubscriptions(live, new Map([['a', '42'], ['b', '42']])), { people: 1, extra: 1 });
});
