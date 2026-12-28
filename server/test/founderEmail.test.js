const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isEnabled, batchSize, skipReason, emailFor, runFounderEmails, sendFounderTest } = require('../services/founderEmail');
const { renderEmail } = require('../services/lifecycleEmails');

const NOW = new Date('2026-12-03T12:00:00Z');
const user = (o = {}) => ({ userId: 7, name: 'Mina Park', email: 'mina@example.com', verified: true, tier: 0, dateCreated: NOW, ...o });

test('switch needs its flag, EMAIL_ENABLED and a secret', () => {
    const on = { FOUNDER_EMAIL_ENABLED: 'true', EMAIL_ENABLED: 'true', SESSION_SECRET: 's' };
    assert.equal(isEnabled(on), true);
    assert.equal(isEnabled({}), false);
    assert.equal(isEnabled({ ...on, FOUNDER_EMAIL_ENABLED: 'false' }), false);
    assert.equal(isEnabled({ ...on, EMAIL_ENABLED: undefined }), false);
    assert.equal(isEnabled({ FOUNDER_EMAIL_ENABLED: 'true', EMAIL_ENABLED: 'true' }), false);
});

test('batch size defaults to 40 and is capped', () => {
    assert.equal(batchSize({}), 40);
    assert.equal(batchSize({ FOUNDER_EMAIL_BATCH: '10' }), 10);
    assert.equal(batchSize({ FOUNDER_EMAIL_BATCH: '9999' }), 200);
});

test('respects opt-out, unverified signups and a previous send', () => {
    assert.equal(skipReason(user()), null);
    assert.equal(skipReason(user({ tier: 2 })), null);
    assert.equal(skipReason(user({ emailPrefs: { marketing: false } })), 'unsubscribed');
    assert.equal(skipReason(user({ verified: false })), 'unverified');
    assert.equal(skipReason(user({ verified: false, googleId: 'g' })), null);
    assert.equal(skipReason(user({ email: null })), 'no-email');
    assert.equal(skipReason(user({ lifecycleEmails: { founder: NOW } })), 'already-sent');
});

test('paying accounts get the thank-you version, free ones the trial line only if they can start it', () => {
    assert.deepEqual(emailFor(user({ tier: 2 })), { type: 'founderPaid', data: { plan: 'Plus' } });
    assert.deepEqual(emailFor(user({ tier: 1 })), { type: 'founderPaid', data: { plan: 'Basic' } });
    // A free month from inviting a friend is not a paid plan.
    const gift = { endsAt: new Date(Date.now() + 86400000) };
    assert.equal(emailFor(user({ tier: 2, giftPlus: gift })).type, 'founderFree');
    assert.deepEqual(emailFor(user()), { type: 'founderFree', data: { trialEligible: true } });
    assert.deepEqual(emailFor(user({ hasUsedFreeTrial: true })), { type: 'founderFree', data: { trialEligible: false } });
});

test('copy: app link, the question, the right offer, no pitch to payers', () => {
    const free = renderEmail('founderFree', { name: 'Mina Park', userId: 7, secret: 's', data: { trialEligible: true } });
    assert.match(free.text, /^Hi Mina,/);
    assert.match(free.text, /hanbokstudy\.com\/app\?utm_source=email/);
    assert.match(free.text, /try Plus free for 7 days/);
    assert.match(free.text, /worth paying for/);
    const after = renderEmail('founderFree', { name: 'Mina', userId: 7, secret: 's', data: { trialEligible: false } });
    assert.doesNotMatch(after.text, /free for 7 days/);
    assert.match(after.text, /Basic is \$40 a year/);
    const paid = renderEmail('founderPaid', { name: 'Mina', userId: 7, secret: 's', data: { plan: 'Basic' } });
    assert.match(paid.text, /being on Basic/);
    assert.doesNotMatch(paid.text, /\$\d/);
    for (const m of [free, after, paid]) {
        assert.ok(m.headers['List-Unsubscribe']);
        assert.doesNotMatch(m.text, /—/); // no em dashes
    }
});

// Minimal stand-in for the users collection
const fakeDb = (users) => ({
    collection: () => ({
        find: (filter) => ({ project: () => ({ sort: () => ({ limit: (n) => ({ toArray: async () =>
            users.filter((u) => (filter.tier.$gt === 0 ? u.tier > 0 : !(u.tier > 0)) && !u.lifecycleEmails?.founder).slice(0, n) }) }) }) }),
        updateOne: async (filter, update) => {
            const u = users.find((x) => x.userId === filter.userId);
            if (update.$set) {
                if (u.lifecycleEmails?.founder) return { modifiedCount: 0 };
                u.lifecycleEmails = { ...(u.lifecycleEmails || {}), founder: NOW };
            }
            if (update.$unset) delete u.lifecycleEmails.founder;
            return { modifiedCount: 1 };
        },
    }),
});

test('sends paying accounts first, once each, and frees the claim on failure', async () => {
    const users = [
        user({ userId: 1, email: 'a@x.com' }),
        user({ userId: 2, email: 'b@x.com', tier: 2 }),
        user({ userId: 3, email: 'fail@x.com' }),
    ];
    const sent = [];
    const send = async (mail) => { if (mail.to === 'fail@x.com') throw new Error('smtp'); sent.push(mail); };
    const s = await runFounderEmails({ db: fakeDb(users), now: NOW, cap: 10, delayMs: 0, secret: 's', send });
    assert.deepEqual(s, { paid: 1, free: 1, failed: 1, skipped: 0 });
    assert.equal(sent[0].to, 'b@x.com');
    assert.match(sent[0].text, /thank you for being on Plus/);
    assert.equal(users[2].lifecycleEmails.founder, undefined);
    const again = await runFounderEmails({ db: fakeDb(users), now: NOW, cap: 10, delayMs: 0, secret: 's', send: async (m) => sent.push(m) });
    assert.equal(again.paid + again.free, 1); // only the failed one is retried
});

test('test send covers every version and needs email turned on', async () => {
    const prev = process.env.EMAIL_ENABLED;
    process.env.EMAIL_ENABLED = 'true';
    const got = [];
    const r = await sendFounderTest({ to: 'me@x.com', secret: 's', send: async (m) => got.push(m) });
    assert.equal(r.sent, 3);
    assert.ok(got.every((m) => m.subject.startsWith('[test]') && m.to === 'me@x.com'));
    process.env.EMAIL_ENABLED = 'false';
    await assert.rejects(sendFounderTest({ to: 'me@x.com', secret: 's', send: async () => {} }));
    process.env.EMAIL_ENABLED = prev;
});
