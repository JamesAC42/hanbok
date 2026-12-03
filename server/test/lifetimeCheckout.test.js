const test = require('node:test');
const assert = require('node:assert');
const { grantLifetime, stopOldSubscription, lifetimeNeedsAttention } = require('../utils/lifetimeCheckout');

// A tiny in-memory stand-in for the two collections grantLifetime touches.
const get = (doc, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), doc);
const put = (doc, path, value) => {
    const keys = path.split('.');
    let cur = doc;
    for (const k of keys.slice(0, -1)) cur = cur[k] ??= {};
    cur[keys.at(-1)] = value;
};
const drop = (doc, path) => {
    const keys = path.split('.');
    const parent = get(doc, keys.slice(0, -1).join('.')) ?? (keys.length === 1 ? doc : undefined);
    if (parent) delete parent[keys.at(-1)];
};
const matches = (doc, filter) => Object.entries(filter).every(([path, want]) => {
    const have = get(doc, path);
    if (want && typeof want === 'object' && '$exists' in want) return (have !== undefined) === want.$exists;
    return have === want;
});
const collection = (rows = []) => ({
    rows,
    async updateOne(filter, update, opts = {}) {
        let doc = rows.find((r) => matches(r, filter));
        let inserted = false;
        if (!doc) {
            if (!opts.upsert) return { matchedCount: 0, modifiedCount: 0 };
            doc = {};
            for (const [k, v] of Object.entries(filter)) if (typeof v !== 'object') put(doc, k, v);
            rows.push(doc);
            inserted = true;
        }
        for (const [k, v] of Object.entries(update.$set || {})) put(doc, k, v);
        for (const k of Object.keys(update.$unset || {})) drop(doc, k);
        for (const [k, v] of Object.entries(update.$inc || {})) put(doc, k, (get(doc, k) || 0) + v);
        if (inserted) for (const [k, v] of Object.entries(update.$setOnInsert || {})) put(doc, k, v);
        return { matchedCount: 1, modifiedCount: 1 };
    },
    find(filter) { return { toArray: async () => rows.filter((r) => matches(r, filter)).map((r) => structuredClone(r)) }; },
});
const makeDb = (users) => {
    const cols = { users: collection(users), transactions: collection() };
    return { cols, collection: (name) => cols[name] };
};

// Fake Stripe: holds one subscription; the first `failures` cancel/update calls throw.
const makeStripe = (sub, failures = 0) => {
    let left = failures;
    const fail = () => { if (left > 0) { left -= 1; throw new Error('Stripe is down'); } };
    return {
        sub,
        subscriptions: {
            retrieve: async () => ({ ...sub }),
            cancel: async () => { fail(); sub.status = 'canceled'; return sub; },
            update: async (_id, params) => { fail(); Object.assign(sub, params); return sub; },
        },
    };
};

const session = { id: 'cs_life_1', amount_total: 19900, currency: 'usd', payment_status: 'paid', customer: 'cus_1', metadata: { priceId: 'price_life', lifetime: 'true' } };
const noWait = { delays: [0], sleep: async () => {} };

for (const [label, status, expected] of [
    ['trial', 'trialing', { status: 'canceled' }],
    ['paid', 'active', { status: 'active', cancel_at_period_end: true }],
]) {
    test(`${label} subscriber: a failed stop throws and is flagged, the replay finishes it`, async () => {
        const user = { userId: 7, tier: 2, subscription: { stripeSubscriptionId: 'sub_1', status: 'active' } };
        const db = makeDb([structuredClone(user)]);
        const stripe = makeStripe({ id: 'sub_1', status, cancel_at_period_end: false }, 1);

        // First delivery: Stripe fails, so the webhook must not report success.
        await assert.rejects(grantLifetime({ db, stripe, user, session, ...noWait }), /Stripe is down/);
        let saved = db.cols.users.rows[0];
        assert.ok(saved.lifetime.purchasedAt, 'lifetime granted on the first try');
        assert.strictEqual(saved.lifetime.stopFailed.subscriptionId, 'sub_1');
        assert.deepStrictEqual((await lifetimeNeedsAttention(db)).map((r) => r.userId), [7]);
        const firstPurchase = saved.lifetime.purchasedAt;

        // Stripe resends checkout.session.completed with the same session.
        await grantLifetime({ db, stripe, user: structuredClone(saved), session, ...noWait });
        saved = db.cols.users.rows[0];
        assert.strictEqual(saved.tier, 2);
        assert.strictEqual(saved.lifetime.purchasedAt, firstPurchase, 'lifetime not re-granted');
        assert.strictEqual(saved.lifetime.stopFailed, undefined, 'flag cleared');
        assert.strictEqual(saved.lifetime.stopFailures, 1);
        assert.deepStrictEqual(await lifetimeNeedsAttention(db), []);
        assert.strictEqual(db.cols.transactions.rows.length, 1, 'exactly one purchase record');
        for (const [k, v] of Object.entries(expected)) assert.strictEqual(stripe.sub[k], v, `old plan ${k}`);
    });
}

test('retries inside one delivery before giving up', async () => {
    const stripe = makeStripe({ id: 'sub_2', status: 'active', cancel_at_period_end: false }, 2);
    const action = await stopOldSubscription({ stripe, subscriptionId: 'sub_2', delays: [0, 1, 1], sleep: async () => {} });
    assert.strictEqual(action, 'cancelAtPeriodEnd');
    assert.strictEqual(stripe.sub.cancel_at_period_end, true);
});

test('no old plan: grants once and records one purchase across replays', async () => {
    const user = { userId: 8, tier: 0 };
    const db = makeDb([structuredClone(user)]);
    const stripe = makeStripe({});
    await grantLifetime({ db, stripe, user, session, ...noWait });
    await grantLifetime({ db, stripe, user: db.cols.users.rows[0], session, ...noWait });
    assert.strictEqual(db.cols.users.rows[0].tier, 2);
    assert.strictEqual(db.cols.transactions.rows.length, 1);
});

test('an old plan already marked cancelled is left alone', async () => {
    const user = { userId: 9, subscription: { stripeSubscriptionId: 'sub_3', status: 'cancelled' } };
    const db = makeDb([structuredClone(user)]);
    let called = false;
    const stripe = { subscriptions: { retrieve: async () => { called = true; } } };
    const result = await grantLifetime({ db, stripe, user, session, ...noWait });
    assert.strictEqual(result.oldSubscription, null);
    assert.strictEqual(called, false);
});
