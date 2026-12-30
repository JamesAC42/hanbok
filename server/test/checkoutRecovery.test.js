const { test } = require('node:test');
const assert = require('node:assert/strict');
const { skipReason, sendCheckoutRecovery } = require('../services/checkoutRecovery');
const { renderEmail } = require('../services/lifecycleEmails');

const ENV = { EMAIL_ENABLED: 'true', SESSION_SECRET: 's' };
const eligible = () => true;
const session = (overrides = {}) => ({ client_reference_id: '7', metadata: { trial: 'true' }, ...overrides });
const user = (overrides = {}) => ({ userId: 7, name: 'Mina Park', email: 'mina@example.com', tier: 0, ...overrides });

const fakeDb = (doc) => {
    const state = { doc: structuredClone(doc) };
    return {
        state,
        collection: () => ({
            findOne: async (q) => (state.doc.userId === q.userId ? state.doc : null),
            updateOne: async (q, u) => {
                if (state.doc.userId !== q.userId) return { modifiedCount: 0 };
                if (q['trialEmails.checkoutRecovery'] && state.doc.trialEmails?.checkoutRecovery) return { modifiedCount: 0 };
                if (u.$set) state.doc.trialEmails = { ...(state.doc.trialEmails || {}), checkoutRecovery: u.$set['trialEmails.checkoutRecovery'] };
                if (u.$unset && state.doc.trialEmails) delete state.doc.trialEmails.checkoutRecovery;
                return { modifiedCount: 1 };
            },
        }),
    };
};

test('only trial checkouts by people who can still start the trial', () => {
    assert.equal(skipReason(user(), session(), eligible), null);
    assert.equal(skipReason(user(), session({ metadata: {} }), eligible), 'not-trial');
    assert.equal(skipReason(user(), session({ metadata: { trial: 'true', autoTrialCarryOver: 'true' } }), eligible), 'not-trial');
    assert.equal(skipReason(null, session(), eligible), 'no-user');
    assert.equal(skipReason(user({ emailPrefs: { marketing: false } }), session(), eligible), 'unsubscribed');
    assert.equal(skipReason(user({ tier: 2, subscription: { stripeSubscriptionId: 'sub_1' } }), session(), eligible), 'subscribed');
    assert.equal(skipReason(user(), session(), () => false), 'not-eligible');
    assert.equal(skipReason(user({ trialEmails: { checkoutRecovery: new Date() } }), session(), eligible), 'already-sent');
});

test('email says nothing was charged and links back to plans', () => {
    const mail = renderEmail('checkoutRecovery', { name: 'Mina Park', userId: 7, secret: 's', data: { days: 7 } });
    assert.match(mail.subject, /7 free days/);
    assert.match(mail.text, /nothing was charged/);
    assert.match(mail.text, /\/pricing\?billing=monthly&/);
    assert.match(mail.text, /then \$[\d.]+ a month if you keep it/);
});

test('sends once, only with email on', async () => {
    const sent = [];
    const send = async (m) => { sent.push(m); };
    assert.equal(await sendCheckoutRecovery({ db: fakeDb(user()), session: session(), send, env: {} }), 'disabled');
    const db = fakeDb(user());
    assert.equal(await sendCheckoutRecovery({ db, session: session(), send, env: ENV }), 'sent');
    assert.equal(await sendCheckoutRecovery({ db, session: session(), send, env: ENV }), 'already-sent');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, 'mina@example.com');
});

test('a failed send releases the claim', async () => {
    const db = fakeDb(user());
    await assert.rejects(sendCheckoutRecovery({ db, session: session(), send: async () => { throw new Error('smtp'); }, env: ENV }));
    assert.equal(db.state.doc.trialEmails.checkoutRecovery, undefined);
});
