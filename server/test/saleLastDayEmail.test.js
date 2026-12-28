const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
    isEnabled, activeDays, keyFor, sendWindow, inWindow, closesLabel, lastDayData, runLastDayEmails, SAMPLE_LAST_DAY,
} = require('../services/saleLastDayEmail');
const { renderEmail } = require('../services/lifecycleEmails');

// The real New Year sale: the coupon stops at 05:59Z, 12:59 AM Eastern on Jan 3.
const ENDS = '2027-01-03T05:59:00.000Z';
const OFFER = { amount: 199, currency: 'usd', sale: { couponId: 'zTUUxoMQ', amountOff: 50, price: 149, endsAt: ENDS, name: 'New Year sale' } };
const KEY = keyFor('zTUUxoMQ');
const LAST_DAY = new Date('2027-01-02T16:00:00Z'); // 11 AM Eastern on Jan 2
const user = (o = {}) => ({ userId: 7, name: 'Mina Park', email: 'mina@example.com', verified: true, tier: 0, dateCreated: LAST_DAY, ...o });

test('off unless its own flag, EMAIL_ENABLED and a secret are set', () => {
    const on = { SALE_LAST_DAY_EMAIL_ENABLED: 'true', EMAIL_ENABLED: 'true', SESSION_SECRET: 's' };
    assert.equal(isEnabled(on), true);
    assert.equal(isEnabled({ ...on, SALE_LAST_DAY_EMAIL_ENABLED: 'false' }), false);
    assert.equal(isEnabled({ SALE_EMAIL_ENABLED: 'true', EMAIL_ENABLED: 'true', SESSION_SECRET: 's' }), false);
    assert.equal(activeDays({}), 30);
    assert.equal(activeDays({ SALE_LAST_DAY_ACTIVE_DAYS: '14' }), 14);
});

test('sends only on the last day, from 9:59 AM to 9:59 PM Eastern', () => {
    const w = sendWindow(ENDS);
    assert.equal(w.startsAt.toISOString(), '2027-01-02T14:59:00.000Z');
    assert.equal(w.stopsAt.toISOString(), '2027-01-03T02:59:00.000Z');
    assert.equal(inWindow(new Date('2027-01-01T16:00:00Z'), ENDS), false);
    assert.equal(inWindow(LAST_DAY, ENDS), true);
    assert.equal(inWindow(new Date('2027-01-03T03:00:00Z'), ENDS), false);
});

test('says midnight Eastern when the coupon lasts that long, else the real time', () => {
    assert.equal(closesLabel(ENDS), 'midnight Eastern time (9 PM Pacific)');
    assert.equal(closesLabel('2027-01-03T05:00:00.000Z'), 'midnight Eastern time (9 PM Pacific)');
    assert.equal(closesLabel('2027-01-03T04:00:00.000Z'), '11:00 PM Eastern time');
    assert.equal(lastDayData(OFFER).ends, 'January 2');
    assert.equal(lastDayData({ amount: 199, sale: null }), null);
});

test('the email names the sale price, list price and closing time', () => {
    const mail = renderEmail('lifetimeSaleLastDay', { name: 'Mina Park', userId: 7, secret: 's', data: lastDayData(OFFER) });
    assert.match(mail.subject, /Last day: Lifetime Plus is \$149 until tonight/);
    assert.match(mail.text, /\$199/);
    assert.match(mail.text, /midnight Eastern time \(9 PM Pacific\)/);
    assert.match(mail.text, /utm_campaign=lifetimeSaleLastDay/);
    assert.ok(mail.headers['List-Unsubscribe']);
    assert.equal(SAMPLE_LAST_DAY.price, '$149');
});

const fakeDb = (users) => {
    const get = (u, k) => k.split('.').reduce((o, part) => (o == null ? undefined : o[part]), u);
    const matches = (u, q) => Object.entries(q).every(([k, v]) => {
        if (k === '$or') return v.some((sub) => matches(u, sub));
        const val = get(u, k);
        if (v && typeof v === 'object' && !(v instanceof Date)) {
            if ('$in' in v) return v.$in.includes(val);
            if ('$nin' in v) return !v.$nin.includes(val ?? null) && !v.$nin.includes(val);
            if ('$exists' in v) return (val !== undefined) === v.$exists;
            if ('$ne' in v) return val !== v.$ne;
            if ('$type' in v) return typeof val === v.$type;
            if ('$not' in v) return !((val || 0) > v.$not.$gt);
        }
        return val === v;
    });
    return {
        collection: () => ({
            find: (q) => ({ project: () => ({ sort: () => ({ limit: (n) => ({ toArray: async () => users.filter((u) => matches(u, q)).slice(0, n) }) }) }) }),
            updateOne: async (q, update) => {
                const u = users.find((x) => matches(x, q));
                if (!u) return { modifiedCount: 0 };
                for (const [k, v] of Object.entries(update.$set || {})) {
                    const [a, b] = k.split('.');
                    u[a] = { ...(u[a] || {}), [b]: v };
                }
                return { modifiedCount: 1 };
            },
        }),
    };
};

test('reaches only recent free learners, once, and only on the last day', async () => {
    const users = [
        user({ userId: 1 }), // free, active: gets it
        user({ userId: 2 }), // free, not active lately
        user({ userId: 3, tier: 2, subscription: { status: 'active' } }), // paying
        user({ userId: 4, tier: 2, subscription: { status: 'trialing' } }), // on a trial
        user({ userId: 5, lifetime: { purchasedAt: LAST_DAY } }), // bought
        user({ userId: 6, emailPrefs: { marketing: false } }), // unsubscribed
        user({ userId: 8, verified: false }), // never verified
        user({ userId: 9, subscription: { status: 'canceled' } }), // ex-payer, free now: gets it
    ];
    const active = [1, 3, 4, 5, 6, 8, 9];
    const sent = [];
    const send = async (mail) => { sent.push(mail); };
    const early = await runLastDayEmails({ db: fakeDb(users), now: new Date('2027-01-01T16:00:00Z'), delayMs: 0, secret: 's', offer: OFFER, active, send });
    assert.equal(early.inWindow, false);
    assert.equal(sent.length, 0);

    const run = await runLastDayEmails({ db: fakeDb(users), now: LAST_DAY, delayMs: 0, secret: 's', offer: OFFER, active, send });
    assert.equal(run.sent, 2);
    assert.deepEqual(users.filter((u) => u.lifecycleEmails?.[KEY]).map((u) => u.userId), [1, 9]);

    const again = await runLastDayEmails({ db: fakeDb(users), now: LAST_DAY, delayMs: 0, secret: 's', offer: OFFER, active, send });
    assert.equal(again.sent, 0);
});
