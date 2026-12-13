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
