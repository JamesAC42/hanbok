const test = require('node:test');
const assert = require('node:assert');
const { buildPlayTesters, planOf } = require('../lib/playTesters');

const now = new Date('2027-01-08T12:00:00Z');
const ago = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
const launch = (userId, days, visitorId = null) => ({ userId, visitorId, at: ago(days) });

test('statuses: done at 14 days apart, on track while recent, check when quiet', () => {
    const r = buildPlayTesters({
        now,
        launches: [
            launch(1, 16), launch(1, 1), // 15 days apart -> done
            launch(2, 5), launch(2, 0), // recent, day 6 -> onTrack
            launch(3, 15), launch(3, 6), // first 15 days ago, quiet since day 9 -> check
        ],
        users: [{ userId: 1, email: 'a@x.com' }, { userId: 2, email: 'b@x.com' }, { userId: 3, email: 'c@x.com' }],
    });
    const by = Object.fromEntries(r.people.map((p) => [p.userId, p.status]));
    assert.deepStrictEqual(by, { 1: 'done', 2: 'onTrack', 3: 'check' });
    assert.deepStrictEqual([r.totals.done, r.totals.onTrack, r.totals.check], [1, 1, 1]);
    assert.strictEqual(r.people[0].status, 'done');
});

test('signed-out launches join the account that signed in on that browser; others are counted', () => {
    const r = buildPlayTesters({
        now,
        launches: [launch(null, 3, 'vid-aaaaaaaa'), launch(null, 2, 'vid-bbbbbbbb')],
        linkRows: [{ userId: 7, visitorId: 'vid-aaaaaaaa' }],
        users: [{ userId: 7, email: 'z@x.com', tier: 2, subscription: { stripeSubscriptionId: 'sub_1', status: 'active' } }],
    });
    assert.strictEqual(r.people.length, 1);
    assert.strictEqual(r.people[0].email, 'z@x.com');
    assert.strictEqual(r.people[0].plan, 'Plus (paying)');
    assert.strictEqual(r.totals.signedOutDevices, 1);
});

test('admin accounts are left out', () => {
    const r = buildPlayTesters({ now, launches: [launch(1, 2)], users: [{ userId: 1, email: 'Me@x.com' }], adminEmails: ['me@x.com'] });
    assert.strictEqual(r.people.length, 0);
    assert.strictEqual(r.totals.skippedAdmin, 1);
});

test('planOf', () => {
    assert.strictEqual(planOf({ lifetime: { purchasedAt: new Date() } }), 'Plus lifetime');
    assert.strictEqual(planOf({ tier: 0 }), 'Free');
    assert.strictEqual(planOf({ tier: 2, subscription: { stripeSubscriptionId: 's', status: 'trialing' } }), 'Plus trial');
});

test('signed-out phones carry country and whether they opened before the test', () => {
    const r = buildPlayTesters({
        now: new Date('2026-12-24T12:00:00Z'),
        launches: [
            { userId: null, visitorId: 'vid-review01', at: new Date('2026-12-20T10:00:00Z') },
            { userId: null, visitorId: 'vid-tester01', at: new Date('2026-12-24T09:00:00Z'), country: 'GB' },
        ],
    });
    assert.strictEqual(r.totals.signedOutDevices, 2);
    assert.strictEqual(r.totals.signedOutBeforeTest, 1);
    assert.deepStrictEqual(r.signedOut.map((d) => [d.beforeTest, d.country]), [[true, null], [false, 'GB']]);
});

test('account launches from before the test opened are left out', () => {
    const r = buildPlayTesters({
        now: new Date('2026-12-24T12:00:00Z'),
        launches: [
            { userId: 5, at: new Date('2026-12-21T10:00:00Z') },
            { userId: 6, at: new Date('2026-12-21T10:00:00Z') },
            { userId: 6, at: new Date('2026-12-23T10:00:00Z') },
        ],
        users: [{ userId: 5, email: 'e@x.com' }, { userId: 6, email: 'f@x.com' }],
    });
    assert.deepStrictEqual(r.people.map((p) => [p.userId, p.sessions]), [['6', 1]]);
});
