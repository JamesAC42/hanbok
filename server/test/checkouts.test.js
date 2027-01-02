const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkoutsFrom, recoveryFrom } = require('../controllers/admin/checkouts');

const NOW = Date.parse('2026-12-30T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const PLUS_MONTHLY = 'price_1QtBf2Dv6kE7Gatasq6pq1Tc';
const PLUS_YEARLY = 'price_1RjhBODv6kE7GatajkAfu5cB';
const session = (userId, daysAgo, priceId, status, metadata = {}) => ({
    client_reference_id: String(userId),
    created: Math.floor((NOW - daysAgo * DAY) / 1000),
    status,
    metadata: { priceId, ...metadata },
});
const users = new Map([
    [1, { dateCreated: new Date(NOW - 2 * DAY), admin: false }],
    [2, { dateCreated: new Date(NOW - 90 * DAY), admin: false }],
    [9, { dateCreated: new Date(NOW - 400 * DAY), admin: true }],
]);

test('counts pages and people, by plan and button, without admin accounts', () => {
    const out = checkoutsFrom([
        session(1, 1.9, PLUS_YEARLY, 'expired', { trial: 'true', checkoutSource: 'limitTrial' }),
        session(1, 1.8, PLUS_MONTHLY, 'complete', { trial: 'true', checkoutSource: 'pricing' }),
        session(2, 3, 'price_life', 'complete', { lifetime: 'true', checkoutSource: 'pricing' }),
        session(2, 20, PLUS_MONTHLY, 'expired'),
        session(9, 1, PLUS_MONTHLY, 'complete'),
    ], users, { now: NOW, days: 7 });
    assert.deepEqual([out.opened, out.finished, out.people, out.peopleFinished], [3, 2, 2, 2]);
    assert.deepEqual(out.byPlan.plusYearly, { opened: 1, finished: 0, people: 1, peopleFinished: 0 });
    assert.equal(out.byPlan.lifetime.finished, 1);
    assert.equal(out.lifetimeByButton.pricing.finished, 1);
    assert.deepEqual([out.subscriptions.opened, out.subscriptions.people, out.subscriptions.peopleFinished], [2, 1, 1]);
    assert.equal(out.subscriptions.byButton.limitTrial.finished, 0);
    assert.equal(out.subscriptions.byAccount.firstDay.opened, 2);
    assert.doesNotMatch(JSON.stringify(out), /userId/);
});

test('recovery email: sent in the window, and who subscribed after it', () => {
    const at = (d) => new Date(NOW - d * DAY);
    const list = [
        { trialEmails: { checkoutRecovery: at(2) }, subscription: { startDate: at(1) } },
        { trialEmails: { checkoutRecovery: at(2) }, subscription: { startDate: at(5) } },
        { trialEmails: { checkoutRecovery: at(3) } },
        { trialEmails: { checkoutRecovery: at(20) }, subscription: { startDate: at(19) } },
    ];
    assert.deepEqual(recoveryFrom(list, { now: NOW, days: 7 }), { sent: 3, subscribedAfter: 1 });
});
