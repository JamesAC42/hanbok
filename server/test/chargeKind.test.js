const { test } = require('node:test');
const assert = require('node:assert/strict');
// database.js reads this when it is first required.
process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
const { chargeKind } = require('../controllers/admin/revenue');

test('labels subscription, lifetime and pack charges', () => {
    assert.equal(chargeKind({ invoice: 'in_1', amount: 1000 }), 'subscription');
    assert.equal(chargeKind({ invoice: null, amount: 19900 }), 'lifetime');
    assert.equal(chargeKind({ invoice: null, amount: 14900, metadata: { lifetime: 'true' } }), 'lifetime');
    assert.equal(chargeKind({ invoice: null, amount: 100, metadata: {} }), 'one-time');
});

const { failedInvoiceSubscription } = require('../controllers/handleWebhook');
test('finds the subscription on a failed invoice across Stripe API versions', () => {
    assert.equal(failedInvoiceSubscription({ subscription: 'sub_1' }), 'sub_1');
    assert.equal(failedInvoiceSubscription({ parent: { subscription_details: { subscription: 'sub_2' } } }), 'sub_2');
    assert.equal(failedInvoiceSubscription({ subscription: { id: 'sub_3' } }), 'sub_3');
    assert.equal(failedInvoiceSubscription({}), null);
});
