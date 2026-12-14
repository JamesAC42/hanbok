process.env.MONGODB_DB ||= 'test';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cancelWhy } = require('../controllers/admin/revenue');

test('reads the reason and comment from the billing page', () => {
    assert.deepEqual(cancelWhy({ cancellation_details: { feedback: 'too_expensive', comment: 'student budget', reason: 'cancellation_requested' } }),
        { feedback: 'Too expensive', comment: 'student budget' });
});

test('no reason given means nothing to show', () => {
    assert.equal(cancelWhy({ cancellation_details: { reason: 'cancellation_requested', feedback: null, comment: null } }), null);
    assert.equal(cancelWhy({}), null);
});
