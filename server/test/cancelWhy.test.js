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

const { savedWith } = require('../controllers/admin/revenue');
const from = Date.parse('2026-12-08T00:00:00Z');
const t = (iso) => Date.parse(iso) / 1000;

test('a discount added later to a live subscription is a save', () => {
    const sub = { status: 'active', created: t('2026-11-01T00:00:00Z'), discounts: [{ id: 'di_1', start: t('2026-12-14T18:00:00Z'), coupon: { id: 'keep50', percent_off: 50 } }] };
    const saved = savedWith(sub, from);
    assert.equal(saved.coupon.id, 'keep50');
});

test('a coupon used at checkout, or a sub still set to cancel, is not a save', () => {
    const created = t('2026-12-14T09:00:00Z');
    assert.equal(savedWith({ status: 'active', created, discounts: [{ start: created + 5, coupon: { id: 'x' } }] }, from), null);
    assert.equal(savedWith({ status: 'active', cancel_at_period_end: true, created: t('2026-11-01T00:00:00Z'), discounts: [{ start: t('2026-12-14T18:00:00Z'), coupon: { id: 'x' } }] }, from), null);
});

test('snapshot exports cancel reasons as counts, never comments', () => {
    const { revenueFrom } = require('../controllers/admin/snapshot');
    const ev = (feedback, comment) => ({ type: 'cancelling', why: { feedback, comment }, plan: 'Basic', interval: 'monthly' });
    const week = {
        available: true, currency: 'usd', mrr: 1, subscribers: {}, revenue: {}, plans: [], mrrHistory: [],
        events: [ev('Too expensive', 'my name is Jo, student'), ev('Too expensive', null), ev(null, 'just a comment'), { type: 'saved' }],
    };
    const out = revenueFrom(week, { subscribers: {}, revenue: {} });
    assert.deepEqual(out.cancelReasons7d, { 'Too expensive': 2, 'No reason picked': 1 });
    assert.equal(out.saves7d, 1);
    assert.ok(!JSON.stringify(out).includes('Jo'));
});
