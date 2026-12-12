process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder';
process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
const test = require('node:test');
const assert = require('node:assert');
const { checkoutTags } = require('../controllers/createCheckoutSession');
const { payersFrom } = require('../controllers/admin/payers');

test('checkout keeps the button that started it, and only plain names', () => {
    assert.deepStrictEqual(checkoutTags({ source: 'layerGate', placement: 'map' }), { checkoutSource: 'layerGate', checkoutPlacement: 'map' });
    assert.deepStrictEqual(checkoutTags({ source: 'trialCard' }), { checkoutSource: 'trialCard' });
    assert.deepStrictEqual(checkoutTags({ source: '<script>', placement: 'x'.repeat(41) }), {});
    assert.deepStrictEqual(checkoutTags({ source: 7 }), {});
    assert.deepStrictEqual(checkoutTags(), {});
});

test('payers are counted by the button on their subscription', () => {
    const now = Date.parse('2026-12-20T00:00:00Z');
    const out = payersFrom({
        now,
        people: [
            { firstPaidAt: Date.parse('2026-12-19'), payingNow: true, plan: 'Plus monthly', button: 'layerGate:map' },
            { firstPaidAt: Date.parse('2026-12-19'), payingNow: true, plan: 'Plus monthly', button: 'trialCard:sidebar' },
            { firstPaidAt: Date.parse('2026-03-01'), payingNow: true, plan: 'Basic monthly' },
        ],
        cohorts: [],
        recent: { since: new Date('2026-12-01'), users: [] },
    });
    assert.strictEqual(out.payingNow.button['layerGate:map'], 1);
    assert.strictEqual(out.payingNow.button['trialCard:sidebar'], 1);
    assert.deepStrictEqual(out.rows.map((r) => r.button), [null, 'layerGate:map', 'trialCard:sidebar']);
});
