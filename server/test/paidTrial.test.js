const test = require('node:test');
const assert = require('node:assert');
const { paidTrialCents, paidTrialLineItem, paidTrialCheckoutMessage } = require('../utils/paidTrial');

test('paid trial is off unless PAID_TRIAL_CENTS is set', () => {
    assert.strictEqual(paidTrialCents({}), 0);
    assert.strictEqual(paidTrialCents({ PAID_TRIAL_CENTS: 'x' }), 0);
    assert.strictEqual(paidTrialCents({ PAID_TRIAL_CENTS: '-5' }), 0);
    assert.strictEqual(paidTrialCents({ PAID_TRIAL_CENTS: '100' }), 100);
    assert.strictEqual(paidTrialCents({ PAID_TRIAL_CENTS: '9999' }), 500);
});

test('paid trial line item is a one-time USD charge', () => {
    assert.deepStrictEqual(paidTrialLineItem(100, 7), {
        price_data: { currency: 'usd', unit_amount: 100, product_data: { name: 'First 7 days of Hanbok Plus' } },
        quantity: 1,
    });
});

test('paid trial checkout message names the amount', () => {
    assert.match(paidTrialCheckoutMessage(100, 7), /^\$1\.00 today covers your 7-day trial\. We'll email you 3 days before/);
});
