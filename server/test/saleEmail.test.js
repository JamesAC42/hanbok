const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
    isEnabled, batchSize, keyFor, endLabel, saleData, skipReason, emailFor, runSaleEmails, sendSaleTest, SAMPLE_SALE,
} = require('../services/saleEmail');
const { renderEmail } = require('../services/lifecycleEmails');

const NOW = new Date('2026-12-26T12:00:00Z');
const OFFER = { amount: 199, currency: 'usd', sale: { couponId: 'zTUUxoMQ', amountOff: 50, price: 149, endsAt: '2027-01-03T05:00:00.000Z', name: 'New Year sale' } };
const KEY = keyFor('zTUUxoMQ');
const user = (o = {}) => ({ userId: 7, name: 'Mina Park', email: 'mina@example.com', verified: true, tier: 0, dateCreated: NOW, ...o });

test('switch needs its flag, EMAIL_ENABLED and a secret', () => {
    const on = { SALE_EMAIL_ENABLED: 'true', EMAIL_ENABLED: 'true', SESSION_SECRET: 's' };
    assert.equal(isEnabled(on), true);
    assert.equal(isEnabled({}), false);
    assert.equal(isEnabled({ ...on, SALE_EMAIL_ENABLED: 'false' }), false);
    assert.equal(isEnabled({ ...on, EMAIL_ENABLED: undefined }), false);
    assert.equal(batchSize({}), 40);
    assert.equal(batchSize({ SALE_EMAIL_BATCH: '9999' }), 200);
});

test('sale data comes from the running offer; none without a sale', () => {
    assert.deepEqual(saleData(OFFER), { couponId: 'zTUUxoMQ', name: 'New Year sale', price: '$149', was: '$199', ends: 'January 2' });
    assert.equal(saleData({ amount: 199, sale: null }), null);
    assert.equal(saleData(null), null);
    assert.equal(endLabel(null), null);
    // The real New Year coupon stops at 05:59Z (12:59 AM Eastern on Jan 3):
    // its last day is still January 2.
    assert.equal(endLabel('2027-01-03T05:59:00.000Z'), 'January 2');
    assert.equal(endLabel('2027-01-03T17:00:00.000Z'), 'January 3');
    assert.equal(keyFor('ab$c'), 'sale_abc');
});

test('skips opt-outs, lifetime owners and anyone already sent this sale', () => {
    assert.equal(skipReason(user(), KEY), null);
    assert.equal(skipReason(user({ emailPrefs: { marketing: false } }), KEY), 'unsubscribed');
    assert.equal(skipReason(user({ lifetime: { purchasedAt: NOW } }), KEY), 'has-lifetime');
    assert.equal(skipReason(user({ lifecycleEmails: { [KEY]: NOW } }), KEY), 'already-sent');
    assert.equal(skipReason(user({ lifecycleEmails: { sale_other: NOW } }), KEY), null);
    assert.equal(skipReason(user({ verified: false }), KEY), 'unverified');
});

test('subscribers get the switch version, everyone else the plain one', () => {
    const sale = saleData(OFFER);
    assert.equal(emailFor(user({ tier: 2, subscription: { status: 'active' } }), sale).type, 'lifetimeSalePaid');
    assert.equal(emailFor(user({ tier: 1, subscription: { status: 'active' } }), sale).data.plan, 'Basic');
    assert.equal(emailFor(user(), sale).type, 'lifetimeSaleFree');
    assert.equal(emailFor(user({ tier: 2, subscription: { status: 'canceled' } }), sale).type, 'lifetimeSaleFree');
});

test('both versions name the sale price, the list price and the end date', () => {
    for (const [type, data] of [['lifetimeSaleFree', SAMPLE_SALE], ['lifetimeSalePaid', { ...SAMPLE_SALE, plan: 'Plus' }]]) {
        const mail = renderEmail(type, { name: 'Mina Park', userId: 7, secret: 's', data });
        assert.match(mail.subject, /\$149/);
        assert.match(mail.text, /\$199/);
        assert.match(mail.text, /January 2/);
        assert.match(mail.text, /\/pricing\?[^ ]*#lifetime/);
        assert.ok(mail.headers['List-Unsubscribe']);
    }
    const paid = renderEmail('lifetimeSalePaid', { name: 'Mina', userId: 7, secret: 's', data: { ...SAMPLE_SALE, plan: 'Plus' } });
    assert.match(paid.text, /stops renewing/);
});

// Minimal fake of the users collection for the run.
const fakeDb = (users) => {
    const matches = (u, q) => Object.entries(q).every(([k, v]) => {
        if (k === '$or') return v.some((sub) => matches(u, sub));
        const val = k.split('.').reduce((o, part) => (o == null ? undefined : o[part]), u);
        if (v && typeof v === 'object' && !(v instanceof Date)) {
            if ('$nin' in v && v.$nin.includes(val ?? null)) return false;
            if ('$exists' in v) return (val !== undefined) === v.$exists;
            if ('$ne' in v) return val !== v.$ne;
            if ('$type' in v) return typeof val === v.$type;
            if ('$gt' in v) return (val || 0) > v.$gt;
            if ('$not' in v) return !((val || 0) > v.$not.$gt);
        }
        return val === v;
    });
    return {
        collection: () => ({
            // Newest first and limited, like the real query.
            find: (q) => ({ project: () => ({ sort: () => ({ limit: (n) => ({ toArray: async () => users
                .filter((u) => matches(u, q))
                .sort((a, b) => (b.dateCreated || 0) - (a.dateCreated || 0))
                .slice(0, n) }) }) }) }),
            updateOne: async (q, update) => {
                const u = users.find((x) => matches(x, q));
                if (!u) return { modifiedCount: 0 };
                for (const [k, v] of Object.entries(update.$set || {})) {
                    const [a, b] = k.split('.');
                    u[a] = { ...(u[a] || {}), [b]: v };
                }
                for (const k of Object.keys(update.$unset || {})) {
                    const [a, b] = k.split('.');
                    if (u[a]) delete u[a][b];
                }
                return { modifiedCount: 1 };
            },
        }),
    };
};

test('a run sends once per account during a sale, and nothing without one', async () => {
    const users = [
        user({ userId: 1, tier: 2, subscription: { status: 'active' } }),
        user({ userId: 2 }),
        user({ userId: 3, lifetime: { purchasedAt: NOW } }),
        user({ userId: 4, emailPrefs: { marketing: false } }),
    ];
    const sent = [];
    const send = async (mail) => { sent.push(mail); };
    const none = await runSaleEmails({ db: fakeDb(users), now: NOW, delayMs: 0, secret: 's', offer: { amount: 199, sale: null }, send });
    assert.equal(none.sale, null);
    assert.equal(sent.length, 0);

    const first = await runSaleEmails({ db: fakeDb(users), now: NOW, delayMs: 0, secret: 's', offer: OFFER, send });
    assert.deepEqual([first.paid, first.free, first.failed], [1, 1, 0]);
    assert.deepEqual(sent.map((m) => m.to).sort(), ['mina@example.com', 'mina@example.com']);
    assert.ok(users[0].lifecycleEmails[KEY]);

    const again = await runSaleEmails({ db: fakeDb(users), now: NOW, delayMs: 0, secret: 's', offer: OFFER, send });
    assert.equal(again.paid + again.free, 0);
});

test('test send works before the sale starts, with sample numbers', async () => {
    const prev = process.env.EMAIL_ENABLED;
    process.env.EMAIL_ENABLED = 'true';
    try {
        const sent = [];
        const result = await sendSaleTest({ to: 'me@example.com', secret: 's', offer: null, send: async (m) => { sent.push(m); } });
        assert.deepEqual(result, { sent: 3, sample: true });
        assert.match(sent[2].subject, /Last day/);
        assert.ok(sent.every((m) => m.subject.startsWith('[test] ')));
    } finally {
        if (prev === undefined) delete process.env.EMAIL_ENABLED; else process.env.EMAIL_ENABLED = prev;
    }
});

test('unverified email accounts never crowd out the batch', async () => {
    // 100 newer unverified accounts, then 50 verified ones: a run of 40 must
    // still send 40 (it sent 5-8 when only the newest 80 were looked at).
    const users = [];
    for (let i = 0; i < 100; i++) users.push(user({ userId: 1000 + i, verified: false, dateCreated: new Date(NOW.getTime() - i * 1000) }));
    for (let i = 0; i < 50; i++) users.push(user({ userId: 2000 + i, verified: true, dateCreated: new Date(NOW.getTime() - 10000000 - i * 1000) }));
    users.push(user({ userId: 3000, verified: false, googleId: 'g-1', dateCreated: new Date(NOW.getTime() - 50000) }));
    const sent = [];
    const run = await runSaleEmails({ db: fakeDb(users), now: NOW, cap: 40, delayMs: 0, secret: 's', offer: OFFER, send: async (m) => { sent.push(m); } });
    assert.equal(run.free, 40);
    assert.ok(users.find((u) => u.userId === 3000).lifecycleEmails?.[KEY], 'Google accounts count as verified');
    assert.ok(users.filter((u) => u.userId < 2000).every((u) => !u.lifecycleEmails?.[KEY]));
});
