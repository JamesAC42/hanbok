const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkoutResult } = require('../utils/checkoutResult');

const base = { client_reference_id: '42', status: 'complete', currency: 'usd' };

test('paid subscription reports its amount', () => {
    assert.deepEqual(checkoutResult({ ...base, mode: 'subscription', amount_total: 4000 }, 42),
        { value: 40, currency: 'USD', trial: false });
});

test('lifetime one-time payment reports its amount', () => {
    assert.deepEqual(checkoutResult({ ...base, mode: 'payment', amount_total: 19900 }, '42'),
        { value: 199, currency: 'USD', trial: false });
});

test('card trial is a trial, not a $0 purchase', () => {
    assert.equal(checkoutResult({ ...base, mode: 'subscription', amount_total: 0 }, 42).trial, true);
});

test("someone else's or unfinished session returns nothing", () => {
    assert.equal(checkoutResult({ ...base, amount_total: 4000 }, 7), null);
    assert.equal(checkoutResult({ ...base, status: 'open', amount_total: 4000 }, 42), null);
    assert.equal(checkoutResult(null, 42), null);
});

test('$1 card trial is still a trial start', () => {
    const session = { client_reference_id: '7', status: 'complete', mode: 'subscription', amount_total: 100, currency: 'usd', metadata: { paidTrial: '100' } };
    assert.deepStrictEqual(checkoutResult(session, 7), { value: 1, currency: 'USD', trial: true });
});
