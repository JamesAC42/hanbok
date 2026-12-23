const test = require('node:test');
const assert = require('node:assert');
const { fixCardUrl, retryPayment } = require('../utils/fixCard');

const user = { userId: 7, subscription: { stripeSubscriptionId: 'sub_1', status: 'past_due' } };

const fakeStripe = (over = {}) => {
    const calls = [];
    const sub = { id: 'sub_1', status: 'past_due', customer: 'cus_1', default_payment_method: 'pm_old', latest_invoice: { id: 'in_1', status: 'open' }, ...over.sub };
    return {
        calls,
        subscriptions: {
            retrieve: async (id, opts) => { calls.push(['sub.retrieve', id, opts]); return sub; },
            update: async (id, body) => { calls.push(['sub.update', id, body]); return { ...sub, ...body }; },
        },
        customers: { retrieve: async () => ({ id: 'cus_1', invoice_settings: { default_payment_method: over.card === undefined ? 'pm_new' : over.card } }) },
        invoices: {
            pay: async (id, body) => {
                calls.push(['invoice.pay', id, body]);
                if (over.declined) { const e = new Error('declined'); e.type = 'StripeCardError'; e.code = 'card_declined'; throw e; }
                return { id, status: 'paid' };
            },
        },
        billingPortal: {
            sessions: {
                create: async (body) => {
                    calls.push(['portal', body]);
                    if (over.noFlow && body.flow_data) throw new Error('flow not allowed');
                    return { url: body.flow_data ? 'https://billing.stripe.com/flow' : 'https://billing.stripe.com/plain' };
                },
            },
        },
    };
};

test('fix card opens the payment-method page for the subscription customer and comes back to the profile', async () => {
    const stripe = fakeStripe();
    const r = await fixCardUrl(stripe, user, 'https://hanbokstudy.com/profile?card=updated');
    assert.deepStrictEqual([r.ok, r.url], [true, 'https://billing.stripe.com/flow']);
    const portal = stripe.calls.find((c) => c[0] === 'portal')[1];
    assert.strictEqual(portal.customer, 'cus_1');
    assert.strictEqual(portal.flow_data.type, 'payment_method_update');
    assert.strictEqual(portal.flow_data.after_completion.redirect.return_url, 'https://hanbokstudy.com/profile?card=updated');
});

test('fix card falls back to the plain billing page when the flow is not allowed', async () => {
    const r = await fixCardUrl(fakeStripe({ noFlow: true }), user, 'https://x/profile');
    assert.strictEqual(r.url, 'https://billing.stripe.com/plain');
});

test('fix card with no subscription says so', async () => {
    assert.deepStrictEqual(await fixCardUrl(fakeStripe(), { userId: 1 }, 'u'), { ok: false, reason: 'none' });
});

test('retry puts the new card on the subscription and pays the open invoice with it', async () => {
    const stripe = fakeStripe();
    const r = await retryPayment(stripe, user);
    assert.strictEqual(r.status, 'paid');
    assert.deepStrictEqual(stripe.calls.find((c) => c[0] === 'sub.update').slice(1), ['sub_1', { default_payment_method: 'pm_new' }]);
    assert.deepStrictEqual(stripe.calls.find((c) => c[0] === 'invoice.pay').slice(1), ['in_1', { payment_method: 'pm_new' }]);
});

test('retry reports a declined new card without throwing', async () => {
    assert.strictEqual((await retryPayment(fakeStripe({ declined: true }), user)).status, 'declined');
});

test('retry does nothing when the subscription is no longer failing or there is no card', async () => {
    const active = fakeStripe({ sub: { status: 'active' } });
    assert.strictEqual((await retryPayment(active, user)).status, 'not_failing');
    assert.ok(!active.calls.some((c) => c[0] === 'invoice.pay'));
    const noCard = fakeStripe({ card: null });
    assert.strictEqual((await retryPayment(noCard, user)).status, 'no_card');
    assert.ok(!noCard.calls.some((c) => c[0] === 'invoice.pay'));
});

test('retry keeps the subscription card when it is already the new one', async () => {
    const stripe = fakeStripe({ sub: { default_payment_method: 'pm_new' } });
    await retryPayment(stripe, user);
    assert.ok(!stripe.calls.some((c) => c[0] === 'sub.update'));
});

const fakeDb = () => {
    const updates = [];
    return { updates, collection: () => ({ updateOne: async (q, u) => { updates.push([q, u]); return { modifiedCount: 1 }; } }) };
};
const subWith = (status, lookup_key, id = 'price_x') => ({
    subscriptions: { retrieve: async () => ({ id: 'sub_1', status, items: { data: [{ price: { id, lookup_key } }] } }) },
});

test('a paid retry puts the payer back on Plus straight away', async () => {
    const { restorePlan } = require('../utils/fixCard');
    const db = fakeDb();
    const tier = await restorePlan(db, subWith('active', 'hanbok_plus_monthly_999'), user);
    assert.strictEqual(tier, 2);
    assert.deepStrictEqual(db.updates[0], [
        { userId: 7, 'subscription.stripeSubscriptionId': 'sub_1' },
        { $set: { tier: 2, 'subscription.status': 'active' } },
    ]);
});

test('no plan change while the subscription is still failing or the price is unknown', async () => {
    const { restorePlan } = require('../utils/fixCard');
    const db = fakeDb();
    assert.strictEqual(await restorePlan(db, subWith('past_due', 'hanbok_plus_monthly_999'), user), null);
    assert.strictEqual(await restorePlan(db, subWith('active', null, 'price_unknown'), user), null);
    assert.strictEqual(db.updates.length, 0);
});

test('the staging card-test helpers are off on the live site', async () => {
    const tools = require('../controllers/stagingTools');
    const before = process.env.STAGING_TOOLS;
    delete process.env.STAGING_TOOLS;
    const codes = [];
    for (const name of ['endTrial', 'cardTrial', 'setCard']) {
        await tools[name]({ session: { user: { userId: 7 } }, body: {} }, { status: (c) => { codes.push(c); return { json: () => {} }; } });
    }
    if (before !== undefined) process.env.STAGING_TOOLS = before;
    assert.deepStrictEqual(codes, [404, 404, 404]);
});

const paidElsewhere = (over = {}) => {
    const calls = [];
    return {
        calls,
        invoices: { retrieve: async (id, opts) => { calls.push(['invoice', id, opts]); return { id, status: over.status || 'paid', payment_intent: { payment_method: over.paidWith === undefined ? 'pm_new' : over.paidWith } }; } },
        subscriptions: { update: async (id, body) => { calls.push(['sub.update', id, body]); return {}; } },
    };
};

test('a failed invoice paid on Stripe\'s own page moves renewals to the card that paid it', async () => {
    const { adoptPayingCard } = require('../utils/fixCard');
    const stripe = paidElsewhere();
    const r = await adoptPayingCard(stripe, { id: 'sub_1', latest_invoice: 'in_1', default_payment_method: 'pm_old' });
    assert.strictEqual(r, 'pm_new');
    assert.deepStrictEqual(stripe.calls.at(-1), ['sub.update', 'sub_1', { default_payment_method: 'pm_new' }]);
});

test('no card change when the same card paid, the invoice is not paid, or there is no invoice', async () => {
    const { adoptPayingCard } = require('../utils/fixCard');
    const same = paidElsewhere({ paidWith: 'pm_old' });
    assert.strictEqual(await adoptPayingCard(same, { id: 'sub_1', latest_invoice: { id: 'in_1' }, default_payment_method: { id: 'pm_old' } }), null);
    const open = paidElsewhere({ status: 'open' });
    assert.strictEqual(await adoptPayingCard(open, { id: 'sub_1', latest_invoice: 'in_1', default_payment_method: 'pm_old' }), null);
    assert.strictEqual(await adoptPayingCard(paidElsewhere(), { id: 'sub_1' }), null);
    assert.ok(![...same.calls, ...open.calls].some((c) => c[0] === 'sub.update'));
});
