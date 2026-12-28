const test = require('node:test');
const assert = require('node:assert');

process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';

const { deleteUserData, checkRequest, hasLiveSubscription, OWNED } = require('../controllers/deleteAccount');

// A tiny in-memory stand-in for the parts of the Mongo driver we use.
const fakeDb = (data) => {
    const matches = (doc, filter) => Object.entries(filter).every(([k, v]) => (
        v && typeof v === 'object' && Array.isArray(v.$in) ? v.$in.includes(doc[k]) : doc[k] === v
    ));
    return {
        data,
        collection(name) {
            data[name] = data[name] || [];
            const rows = () => data[name];
            return {
                findOne: async (f) => rows().find((d) => matches(d, f)) || null,
                find: (f) => ({ toArray: async () => rows().filter((d) => matches(d, f)) }),
                deleteMany: async (f) => {
                    const before = rows().length;
                    data[name] = rows().filter((d) => !matches(d, f));
                    return { deletedCount: before - data[name].length };
                },
                deleteOne: async (f) => {
                    const i = rows().findIndex((d) => matches(d, f));
                    if (i >= 0) rows().splice(i, 1);
                    return { deletedCount: i >= 0 ? 1 : 0 };
                },
                updateMany: async (f, { $unset }) => {
                    const found = rows().filter((d) => matches(d, f));
                    for (const d of found) for (const key of Object.keys($unset)) delete d[key];
                    return { modifiedCount: found.length };
                },
                insertOne: async (doc) => { rows().push(doc); return { insertedId: 1 }; },
            };
        },
    };
};

const seed = () => fakeDb({
    users: [
        { userId: 7, tier: 2, subscription: { stripeSubscriptionId: 'sub_7', status: 'active' } },
        { userId: 8, tier: 0 },
    ],
    sentences: [{ userId: 7, sentenceId: 1 }, { userId: 8, sentenceId: 2 }],
    flashcard_decks: [{ userId: 7, deckId: 'd7' }, { userId: 8, deckId: 'd8' }],
    deck_cards: [{ deckId: 'd7' }, { deckId: 'd7' }, { deckId: 'd8' }],
    conversations: [{ userId: 7, conversationId: 'c7' }],
    conversation_messages: [{ conversationId: 'c7' }, { conversationId: 'c9' }],
    transactions: [{ userId: 7, sessionId: 'cs_1' }],
});

const quiet = { log() {} };

test('checkRequest needs a signed-in user and the word DELETE', () => {
    assert.strictEqual(checkRequest({ userId: null, confirm: 'DELETE' }).status, 401);
    assert.strictEqual(checkRequest({ userId: 7, confirm: 'yes' }).status, 400);
    assert.strictEqual(checkRequest({ userId: 7, confirm: ' delete ' }).ok, true);
});

test('hasLiveSubscription ignores cancelled plans', () => {
    assert.strictEqual(hasLiveSubscription({ subscription: { stripeSubscriptionId: 's', status: 'active' } }), true);
    assert.strictEqual(hasLiveSubscription({ subscription: { stripeSubscriptionId: 's', status: 'cancelled' } }), false);
    assert.strictEqual(hasLiveSubscription({ tier: 0 }), false);
});

test('deletes the user, their data and linked rows, cancels the plan, keeps payments and other users', async () => {
    const db = seed();
    const cancelled = [];
    const stripe = { subscriptions: { cancel: async (id) => { cancelled.push(id); } } };
    const result = await deleteUserData({ db, stripe, userId: 7, log: quiet });
    assert.strictEqual(result.deleted, true);
    assert.strictEqual(result.subscription, 'cancelled');
    assert.deepStrictEqual(cancelled, ['sub_7']);
    assert.deepStrictEqual(db.data.users.map((u) => u.userId), [8]);
    assert.deepStrictEqual(db.data.sentences.map((s) => s.userId), [8]);
    assert.deepStrictEqual(db.data.deck_cards, [{ deckId: 'd8' }]);
    assert.deepStrictEqual(db.data.conversation_messages, [{ conversationId: 'c9' }]);
    assert.strictEqual(db.data.transactions.length, 1);
    assert.strictEqual(db.data.account_deletions.length, 1);
    assert.strictEqual(db.data.account_deletions[0].userId, undefined);
});

test('invites this account sent go; the one it came from forgets who joined', async () => {
    const { memoryDb } = require('./fixtures/memoryDb');
    const db = memoryDb({
        users: [{ userId: 7, tier: 0 }, { userId: 9, tier: 0, referredBy: { userId: 7, code: 'abcd2345', at: 1 } }],
        invites: [{ friendId: 9, inviterId: 7, status: 'joined' }, { friendId: 7, inviterId: 5, status: 'given', reward: { kind: 'gift' } }],
    });
    await deleteUserData({ db, stripe: null, userId: 7, log: quiet });
    assert.deepStrictEqual(db.data.invites, [{ inviterId: 5, status: 'given', reward: { kind: 'gift' } }]);
    // The friend keeps the longer trial they were promised
    assert.deepStrictEqual(db.data.users, [{ userId: 9, tier: 0, referredBy: { at: 1 } }]);
});

test('stops before deleting anything when Stripe fails', async () => {
    const db = seed();
    const stripe = { subscriptions: { cancel: async () => { throw new Error('stripe down'); } } };
    await assert.rejects(() => deleteUserData({ db, stripe, userId: 7, log: quiet }));
    assert.strictEqual(db.data.users.length, 2);
    assert.strictEqual(db.data.sentences.length, 2);
});

test('a plan already gone on Stripe still lets the account go', async () => {
    const db = seed();
    const stripe = { subscriptions: { cancel: async () => { const e = new Error('No such subscription'); e.code = 'resource_missing'; throw e; } } };
    const result = await deleteUserData({ db, stripe, userId: 7, log: quiet });
    assert.strictEqual(result.subscription, 'already_gone');
    assert.strictEqual(db.data.users.length, 1);
});

test('unknown user deletes nothing', async () => {
    const db = seed();
    const result = await deleteUserData({ db, stripe: null, userId: 99, log: quiet });
    assert.strictEqual(result.deleted, false);
    assert.strictEqual(db.data.users.length, 2);
});

test('OWNED never lists payment records', () => {
    assert.ok(!OWNED.includes('transactions'));
    assert.ok(!OWNED.includes('affiliates'));
    assert.ok(!OWNED.includes('users'));
});
