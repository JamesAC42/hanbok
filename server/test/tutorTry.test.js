const test = require('node:test');
const assert = require('node:assert');

process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';

const { cleanQuestion, tryLanguage, tryConfig, blockReason, canUseTry, claimedConversation, startOfUtcDay, MAX_QUESTION } = require('../controllers/conversations/tutorTry');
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
