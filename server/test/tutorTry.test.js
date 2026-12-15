const test = require('node:test');
const assert = require('node:assert');

process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';

const { cleanQuestion, tryLanguage, tryConfig, blockReason, canUseTry, claimedConversation, saveTryAsConversation, scrubUnclaimedTries, startOfUtcDay, MAX_QUESTION, TRY_TTL_DAYS } = require('../controllers/conversations/tutorTry');
const { TIER_LIMITS } = require('../lib/tutorLimits');

const withEnv = (vars, fn) => {
    const old = {};
    for (const k of Object.keys(vars)) { old[k] = process.env[k]; if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k]; }
    try { return fn(); } finally {
        for (const k of Object.keys(vars)) { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; }
    }
};

// A tutor_tries collection with just enough of the driver for blockReason.
const fakeDb = (rows) => ({
    collection: () => ({
        countDocuments: async (q) => rows.filter((r) => (!q.ip || r.ip === q.ip)
            && (!('userId' in q) || (q.userId === null ? r.userId == null : r.userId === q.userId))
            && r.createdAt >= q.createdAt.$gte).length,
    }),
});

test('cleanQuestion trims, collapses spaces and rejects empty or long questions', () => {
    assert.strictEqual(cleanQuestion('  What   is 은/는?  '), 'What is 은/는?');
    assert.strictEqual(cleanQuestion('a'), null);
    assert.strictEqual(cleanQuestion(42), null);
    assert.strictEqual(cleanQuestion('x'.repeat(MAX_QUESTION + 1)), null);
    assert.strictEqual(cleanQuestion('line one\nline two'), 'line one\nline two');
});

test('tryLanguage keeps taught languages and falls back to Korean', () => {
    assert.strictEqual(tryLanguage('ja'), 'ja');
    assert.strictEqual(tryLanguage('zh-TW'), 'zh-TW');
    assert.strictEqual(tryLanguage('en'), 'ko');
    assert.strictEqual(tryLanguage('xx'), 'ko');
    assert.strictEqual(tryLanguage(undefined), 'ko');
});

test('tryConfig defaults: on, 200 a day, one per IP a week', () => {
    withEnv({ TUTOR_TRY_ENABLED: undefined, TUTOR_TRY_DAILY_CAP: undefined, TUTOR_TRY_DAYS: undefined, TUTOR_TRY_PER_IP: undefined, TUTOR_TRY_FREE_ACCOUNTS: undefined, TUTOR_TRY_PER_ACCOUNT: undefined }, () => {
        assert.deepStrictEqual(tryConfig(), { enabled: true, dailyCap: 200, days: 7, perIp: 1, freeAccounts: true, perAccount: 1 });
    });
    withEnv({ TUTOR_TRY_ENABLED: 'false', TUTOR_TRY_DAILY_CAP: '5', TUTOR_TRY_DAYS: '0', TUTOR_TRY_PER_IP: '3', TUTOR_TRY_FREE_ACCOUNTS: 'false', TUTOR_TRY_PER_ACCOUNT: '4' }, () => {
        assert.deepStrictEqual(tryConfig(), { enabled: false, dailyCap: 5, days: 1, perIp: 3, freeAccounts: false, perAccount: 4 });
    });
    // The limit can't look further back than records are kept.
    withEnv({ TUTOR_TRY_DAYS: '30' }, () => assert.strictEqual(tryConfig().days, TRY_TTL_DAYS - 1));
});

test('blockReason: off, used by this IP this week, busy at the daily cap', async () => {
    const now = new Date('2026-12-15T12:00:00Z');
    const rows = [
        { ip: '1.1.1.1', createdAt: new Date('2026-12-12T12:00:00Z') },
        { ip: '2.2.2.2', createdAt: new Date('2026-12-01T12:00:00Z') },
        { ip: '3.3.3.3', createdAt: new Date('2026-12-15T01:00:00Z') },
    ];
    await withEnv({ TUTOR_TRY_ENABLED: 'false' }, async () => assert.strictEqual(await blockReason(fakeDb(rows), '9.9.9.9', now), 'off'));
    await withEnv({ TUTOR_TRY_ENABLED: undefined, TUTOR_TRY_PER_IP: undefined, TUTOR_TRY_DAILY_CAP: undefined }, async () => {
        assert.strictEqual(await blockReason(fakeDb(rows), '1.1.1.1', now), 'used');
        assert.strictEqual(await blockReason(fakeDb(rows), '2.2.2.2', now), null, 'older than a week');
        assert.strictEqual(await blockReason(fakeDb(rows), null, now), null);
    });
    await withEnv({ TUTOR_TRY_PER_IP: '2' }, async () => assert.strictEqual(await blockReason(fakeDb(rows), '1.1.1.1', now), null));
    await withEnv({ TUTOR_TRY_DAILY_CAP: '1' }, async () => assert.strictEqual(await blockReason(fakeDb(rows), '9.9.9.9', now), 'busy'));
    assert.strictEqual(startOfUtcDay(now).toISOString(), '2026-12-15T00:00:00.000Z');
});

test('blockReason for a free account: one a week per account, not per IP', async () => {
    const now = new Date('2026-12-15T12:00:00Z');
    const rows = [
        { ip: '1.1.1.1', userId: 7, createdAt: new Date('2026-12-12T12:00:00Z') },
        { ip: '1.1.1.1', userId: 8, createdAt: new Date('2026-12-01T12:00:00Z') },
    ];
    await withEnv({ TUTOR_TRY_ENABLED: undefined, TUTOR_TRY_PER_IP: undefined, TUTOR_TRY_DAILY_CAP: undefined, TUTOR_TRY_PER_ACCOUNT: undefined }, async () => {
        assert.strictEqual(await blockReason(fakeDb(rows), null, now, 7), 'used');
        assert.strictEqual(await blockReason(fakeDb(rows), null, now, 8), null, 'older than a week');
        assert.strictEqual(await blockReason(fakeDb(rows), null, now, 9), null);
        // A signed-out visitor on the same IP isn't blocked by an account's question.
        assert.strictEqual(await blockReason(fakeDb(rows), '1.1.1.1', now), null);
    });
});

test('canUseTry: signed out and free accounts yes, paid plans no', () => {
    withEnv({ TUTOR_TRY_FREE_ACCOUNTS: undefined }, () => {
        assert.strictEqual(canUseTry(null), true);
        assert.strictEqual(canUseTry({ userId: 1, tier: 0 }), true);
        assert.strictEqual(canUseTry({ userId: 1 }), true);
        assert.strictEqual(canUseTry({ userId: 1, tier: 1 }), false);
        assert.strictEqual(canUseTry({ userId: 1, tier: 2 }), false);
    });
    withEnv({ TUTOR_TRY_FREE_ACCOUNTS: 'false' }, () => {
        assert.strictEqual(canUseTry(null), true);
        assert.strictEqual(canUseTry({ userId: 1, tier: 0 }), false);
    });
});

test('claimedConversation: an open chat in the account with the question and answer', () => {
    const createdAt = new Date('2026-12-15T10:00:00Z');
    const tryDoc = { question: 'When do I use 了 in a sentence about yesterday and today and tomorrow?', answer: '## 了\n\nIt marks completion.', language: 'zh', createdAt, replyMs: 4000 };
    const { conversation, messages } = claimedConversation({ tryDoc, user: { userId: 7, tier: 0 }, conversationId: 50, userMessageId: 90, aiMessageId: 91, now: createdAt });
    assert.strictEqual(conversation.userId, 7);
    assert.strictEqual(conversation.sentenceId, null);
    assert.strictEqual(conversation.targetLanguage, 'zh');
    assert.strictEqual(conversation.userMessageCount, 1);
    assert.strictEqual(conversation.source, 'public_try');
    assert.ok(conversation.title.length <= 50 && conversation.title.endsWith('...'));
    assert.deepStrictEqual(messages.map((m) => [m.messageId, m.role]), [[90, 'user'], [91, 'assistant']]);
    assert.strictEqual(messages[1].timestamp.getTime() - messages[0].timestamp.getTime(), 4000);
    // A free account can still ask follow-ups in it.
    assert.ok(conversation.userMessageCount < TIER_LIMITS[0].maxUserMessages);
    // Asked from a free account: saved straight away, marked as such.
    const own = claimedConversation({ tryDoc: { ...tryDoc, userId: 7 }, user: { userId: 7, tier: 0 }, conversationId: 51, userMessageId: 92, aiMessageId: 93, now: createdAt });
    assert.strictEqual(own.conversation.source, 'account_try');
});

// --- Saving a try as a chat -------------------------------------------------

// Just enough of MongoDB for saveTryAsConversation and scrubUnclaimedTries:
// equality (null also matches a missing field), $in, $gte, $lt, $type, $exists
// and $or in filters; $set, $unset and upserts with $setOnInsert in updates.
const typeOf = (v) => (typeof v === 'string' ? 'string' : typeof v === 'number' ? 'number' : v === null || v === undefined ? 'null' : 'other');
const sameValue = (a, b) => (b === null ? a === null || a === undefined : a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b);
const matches = (doc, filter) => Object.entries(filter).every(([key, cond]) => {
    if (key === '$or') return cond.some((f) => matches(doc, f));
    const v = doc[key];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
        return Object.entries(cond).every(([op, arg]) => {
            if (op === '$in') return arg.some((a) => sameValue(v, a));
            if (op === '$gte') return v !== undefined && v >= arg;
            if (op === '$lt') return v !== undefined && v < arg;
            if (op === '$type') return typeOf(v) === arg;
            if (op === '$exists') return (key in doc) === arg;
            throw new Error(`fake mongo: no ${op}`);
        });
    }
    return sameValue(v, cond);
});
const applyUpdate = (doc, update) => {
    Object.assign(doc, update.$set || {});
    for (const key of Object.keys(update.$unset || {})) delete doc[key];
};
const fakeMongo = () => {
    const data = {};
    const failures = {};
    const rows = (name) => (data[name] = data[name] || []);
    const maybeFail = (name, op) => {
        const left = failures[`${name}.${op}`];
        if (left > 0) {
            failures[`${name}.${op}`] = left - 1;
            throw new Error(`${name}.${op} failed (test)`);
        }
    };
    const collection = (name) => ({
        findOne: async (filter) => rows(name).find((d) => matches(d, filter)) || null,
        findOneAndUpdate: async (filter, update) => {
            const doc = rows(name).find((d) => matches(d, filter));
            if (!doc) return null;
            applyUpdate(doc, update);
            return { ...doc };
        },
        insertOne: async (doc) => { maybeFail(name, 'insertOne'); rows(name).push({ ...doc }); },
        updateOne: async (filter, update, options = {}) => {
            maybeFail(name, 'updateOne');
            const doc = rows(name).find((d) => matches(d, filter));
            if (doc) { applyUpdate(doc, update); return { matchedCount: 1, modifiedCount: 1 }; }
            if (options.upsert) {
                const plain = Object.fromEntries(Object.entries(filter).filter(([k, v]) => !k.startsWith('$') && (v === null || typeof v !== 'object' || v instanceof Date)));
                const created = { ...plain, ...(update.$setOnInsert || {}) };
                applyUpdate(created, update);
                rows(name).push(created);
                return { matchedCount: 0, upsertedCount: 1 };
            }
            return { matchedCount: 0, modifiedCount: 0 };
        },
        updateMany: async (filter, update) => {
            const hit = rows(name).filter((d) => matches(d, filter));
            hit.forEach((d) => applyUpdate(d, update));
            return { matchedCount: hit.length, modifiedCount: hit.length };
        },
    });
    return { db: { collection }, rows, failNext: (key, times = 1) => { failures[key] = times; } };
};
const counter = () => {
    const next = { conversationId: 100, messageId: 500 };
    return async (name) => next[name]++;
};

const answeredTry = (extra = {}) => ({
    tryId: 'a'.repeat(24),
    ip: '1.2.3.4',
    userId: null,
    question: 'What does 보고 싶어 mean?',
    language: 'ko',
    answer: 'It means "I miss you".',
    replyMs: 3000,
    createdAt: new Date('2026-12-15T10:00:00Z'),
    claimedBy: null,
    ...extra,
});

test('saveTryAsConversation: first save fails, the retry makes exactly one chat with both messages', async () => {
    const mongo = fakeMongo();
    mongo.rows('tutor_tries').push(answeredTry());
    const user = { userId: 7, tier: 0 };
    const nextId = counter();
    const now = new Date('2026-12-15T11:00:00Z');

    // The question message fails to save after the chat itself was written.
    mongo.failNext('conversation_messages.updateOne');
    await assert.rejects(saveTryAsConversation(mongo.db, 'a'.repeat(24), user, { now, nextId }));
    const half = mongo.rows('tutor_tries')[0];
    assert.strictEqual(half.claimLock, undefined, 'the lock is let go so a retry can run');
    assert.strictEqual(half.conversationId, undefined);
    assert.strictEqual(half.question, 'What does 보고 싶어 mean?', 'nothing is lost');

    const conversationId = await saveTryAsConversation(mongo.db, 'a'.repeat(24), user, { now, nextId });
    assert.strictEqual(conversationId, 100);
    assert.strictEqual(mongo.rows('conversations').length, 1);
    assert.deepStrictEqual(mongo.rows('conversations').map((c) => [c.conversationId, c.userId, c.messageCount]), [[100, 7, 2]]);
    const messages = mongo.rows('conversation_messages');
    assert.deepStrictEqual(messages.map((m) => [m.conversationId, m.role, m.content]), [
        [100, 'user', 'What does 보고 싶어 mean?'],
        [100, 'assistant', 'It means "I miss you".'],
    ]);

    // Asking again (say the first reply never reached the browser) gives the same chat.
    assert.strictEqual(await saveTryAsConversation(mongo.db, 'a'.repeat(24), user, { now, nextId }), 100);
    assert.strictEqual(mongo.rows('conversations').length, 1);
    assert.strictEqual(mongo.rows('conversation_messages').length, 2);

    // The text now lives only in the chat.
    const done = mongo.rows('tutor_tries')[0];
    assert.strictEqual(done.conversationId, 100);
    assert.strictEqual(done.question, undefined);
    assert.strictEqual(done.answer, undefined);
    assert.strictEqual(done.claimLock, undefined);
});

test('saveTryAsConversation: a failure before anything is written, then a retry', async () => {
    const mongo = fakeMongo();
    mongo.rows('tutor_tries').push(answeredTry());
    const user = { userId: 7, tier: 0 };
    const now = new Date('2026-12-15T11:00:00Z');
    mongo.failNext('conversations.updateOne');
    await assert.rejects(saveTryAsConversation(mongo.db, 'a'.repeat(24), user, { now, nextId: counter() }));
    assert.strictEqual(mongo.rows('conversations').length, 0);
    assert.strictEqual(await saveTryAsConversation(mongo.db, 'a'.repeat(24), user, { now, nextId: counter() }), 100);
    assert.strictEqual(mongo.rows('conversations').length, 1);
    assert.strictEqual(mongo.rows('conversation_messages').length, 2);
});

test('saveTryAsConversation: another account, expired, unanswered or mid-save', async () => {
    const now = new Date('2026-12-15T11:00:00Z');
    const tryId = 'a'.repeat(24);

    // Claimed by someone else: nothing for this account.
    let mongo = fakeMongo();
    mongo.rows('tutor_tries').push(answeredTry());
    assert.strictEqual(await saveTryAsConversation(mongo.db, tryId, { userId: 7 }, { now, nextId: counter() }), 100);
    assert.strictEqual(await saveTryAsConversation(mongo.db, tryId, { userId: 8 }, { now, nextId: counter() }), null);

    // A free account's own question only goes into that account.
    mongo = fakeMongo();
    mongo.rows('tutor_tries').push(answeredTry({ userId: 7 }));
    assert.strictEqual(await saveTryAsConversation(mongo.db, tryId, { userId: 8 }, { now, nextId: counter() }), null);
    assert.strictEqual(await saveTryAsConversation(mongo.db, tryId, { userId: 7 }, { now, nextId: counter() }), 100);
    assert.strictEqual(mongo.rows('conversations')[0].source, 'account_try');

    // Past the one-day window.
    mongo = fakeMongo();
    mongo.rows('tutor_tries').push(answeredTry());
    assert.strictEqual(await saveTryAsConversation(mongo.db, tryId, { userId: 7 }, { now: new Date('2026-12-16T10:30:00Z'), nextId: counter() }), null);

    // Not answered yet.
    mongo = fakeMongo();
    mongo.rows('tutor_tries').push(answeredTry({ answer: null }));
    assert.strictEqual(await saveTryAsConversation(mongo.db, tryId, { userId: 7 }, { now, nextId: counter() }), null);

    // Another request is saving it right now: "busy", so the browser asks again.
    mongo = fakeMongo();
    mongo.rows('tutor_tries').push(answeredTry({ claimedBy: 7, claimLock: 'x', claimLockAt: new Date(now.getTime() - 5000) }));
    await assert.rejects(saveTryAsConversation(mongo.db, tryId, { userId: 7 }, { now, nextId: counter() }), (e) => e.code === 'TRY_BUSY');
    // A lock left by a crashed request runs out after a minute.
    assert.strictEqual(await saveTryAsConversation(mongo.db, tryId, { userId: 7 }, { now: new Date(now.getTime() + 2 * 60 * 1000), nextId: counter() }), 100);
});

test('scrubUnclaimedTries removes question and answer text once the claim window is over', async () => {
    const mongo = fakeMongo();
    const now = new Date('2026-12-17T12:00:00Z');
    mongo.rows('tutor_tries').push(
        answeredTry({ tryId: 'old', createdAt: new Date('2026-12-16T10:00:00Z') }),
        answeredTry({ tryId: 'fresh', createdAt: new Date('2026-12-17T01:00:00Z') }),
        answeredTry({ tryId: 'claimedBefore', createdAt: new Date('2026-12-15T10:00:00Z'), claimedBy: 7, conversationId: 3 }),
    );
    assert.strictEqual(await scrubUnclaimedTries(mongo.db, now), 2);
    const byId = Object.fromEntries(mongo.rows('tutor_tries').map((r) => [r.tryId, r]));
    assert.strictEqual(byId.old.question, undefined);
    assert.strictEqual(byId.old.answer, undefined);
    assert.strictEqual(byId.old.ip, '1.2.3.4', 'the IP stays for the weekly limit; the TTL index deletes the record');
    assert.strictEqual(byId.claimedBefore.question, undefined);
    assert.strictEqual(byId.fresh.question, 'What does 보고 싶어 mean?', 'still claimable');
    assert.strictEqual(await scrubUnclaimedTries(mongo.db, now), 0);
});
