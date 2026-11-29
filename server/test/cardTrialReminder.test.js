const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chargeText, skipReason, sendCardTrialReminder } = require('../services/cardTrialReminder');
const { renderEmail } = require('../services/lifecycleEmails');

const ENV = { EMAIL_ENABLED: 'true', SESSION_SECRET: 's' };
const TRIAL_END = Math.floor(new Date('2026-12-07T15:00:00Z').getTime() / 1000);

const sub = (overrides = {}) => ({
    id: 'sub_1', status: 'trialing', trial_end: TRIAL_END, cancel_at_period_end: false, cancel_at: null,
    items: { data: [{ price: { unit_amount: 1000, recurring: { interval: 'month' } } }] },
    ...overrides,
});
const user = (overrides = {}) => ({
    userId: 7, name: 'Mina Park', email: 'mina@example.com',
    subscription: { stripeSubscriptionId: 'sub_1' }, ...overrides,
});

// Minimal stand-in for the users collection
const fakeDb = (doc) => {
    const state = { doc: doc ? structuredClone(doc) : null };
    return {
        state,
        collection: () => ({
            findOne: async (q) => (state.doc && state.doc.subscription?.stripeSubscriptionId === q['subscription.stripeSubscriptionId'] ? state.doc : null),
            updateOne: async (q, u) => {
                if (!state.doc || state.doc.userId !== q.userId) return { modifiedCount: 0 };
                if (q['trialEmails.cardTrialEnding'] && state.doc.trialEmails?.cardTrialEnding) return { modifiedCount: 0 };
                if (u.$set) state.doc.trialEmails = { ...(state.doc.trialEmails || {}), cardTrialEnding: u.$set['trialEmails.cardTrialEnding'] };
                if (u.$unset && state.doc.trialEmails) delete state.doc.trialEmails.cardTrialEnding;
                return { modifiedCount: 1 };
            },
        }),
    };
};

test('charge text uses the list price unless a discount applies', () => {
    assert.equal(chargeText(sub()), '$10 a month');
    assert.equal(chargeText(sub({ items: { data: [{ price: { unit_amount: 9900, recurring: { interval: 'year' } } }] } })), '$99 a year');
    assert.equal(chargeText(sub({ discount: { coupon: {} } })), null);
    assert.equal(chargeText(sub({ discounts: ['di_1'] })), null);
});

test('skips cancelled, non-trialing and already-reminded subscriptions', () => {
    assert.equal(skipReason(user(), sub()), null);
    assert.equal(skipReason(null, sub()), 'no-user');
    assert.equal(skipReason(user({ email: null }), sub()), 'no-email');
    assert.equal(skipReason(user(), sub({ status: 'active' })), 'not-trialing');
    assert.equal(skipReason(user(), sub({ cancel_at_period_end: true })), 'cancelling');
    assert.equal(skipReason(user({ trialEmails: { cardTrialEnding: new Date() } }), sub()), 'already-sent');
    // Marketing opt-out doesn't stop a charge reminder
    assert.equal(skipReason(user({ emailPrefs: { marketing: false } }), sub()), null);
});

test('email names the date, the charge and how to cancel', () => {
    const mail = renderEmail('cardTrialEnding', {
        name: 'Mina Park', userId: 7, secret: 's',
        data: { endsAt: new Date(TRIAL_END * 1000), charge: '$10 a month' },
    });
    assert.match(mail.subject, /Monday, December 7/);
    assert.match(mail.text, /charged \$10 a month/);
    assert.match(mail.text, /Manage Subscription/);
    assert.match(mail.text, /\/profile/);
});

test('sends once per account and only when email is on', async () => {
    const sent = [];
    const send = async (m) => { sent.push(m); };
    assert.equal(await sendCardTrialReminder({ db: fakeDb(user()), subscription: sub(), send, env: {} }), 'disabled');

    const db = fakeDb(user());
    assert.equal(await sendCardTrialReminder({ db, subscription: sub(), send, env: ENV }), 'sent');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, 'mina@example.com');
    assert.equal(await sendCardTrialReminder({ db, subscription: sub(), send, env: ENV }), 'already-sent');
    assert.equal(sent.length, 1);
});

test('a failed send releases the claim for a retry', async () => {
    const db = fakeDb(user());
    const fail = async () => { throw new Error('smtp down'); };
    await assert.rejects(sendCardTrialReminder({ db, subscription: sub(), send: fail, env: ENV }));
    assert.equal(db.state.doc.trialEmails.cardTrialEnding, undefined);
});
