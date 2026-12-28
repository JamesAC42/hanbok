process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
const test = require('node:test');
const assert = require('node:assert');
const { dailyBonusFields, bonusOpenToday, useDailyBonus, bonusLastDay } = require('../utils/dailyBonus');

const signedUp = new Date('2026-12-28T20:00:00Z');
const at = (iso) => new Date(iso);
const user = (extra = {}) => ({ userId: 7, tier: 0, dailyBonus: 'on', dateCreated: signedUp, ...extra });

test('no field while the split is off', () => {
    assert.deepStrictEqual(dailyBonusFields({}), {});
    assert.deepStrictEqual(dailyBonusFields({ DAILY_BONUS_TEST: 'false' }), {});
});

test('on: half on, half off', () => {
    const env = { DAILY_BONUS_TEST: 'true' };
    assert.deepStrictEqual(dailyBonusFields(env, () => 0.2), { dailyBonus: 'on' });
    assert.deepStrictEqual(dailyBonusFields(env, () => 0.7), { dailyBonus: 'off' });
});

test('one extra breakdown on each of the 7 days after the sign-up day (UTC)', () => {
    assert.strictEqual(bonusOpenToday(user(), at('2026-12-28T23:59:00Z')), false); // sign-up day
    assert.strictEqual(bonusOpenToday(user(), at('2026-12-29T00:01:00Z')), true); // day 1
    assert.strictEqual(bonusOpenToday(user(), at('2027-01-04T23:00:00Z')), true); // day 7
    assert.strictEqual(bonusOpenToday(user(), at('2027-01-05T00:01:00Z')), false); // day 8
});

test('only once a day, only for the on half, never for paid accounts', () => {
    const day1 = at('2026-12-29T10:00:00Z');
    assert.strictEqual(bonusOpenToday(user({ dailyBonusDay: '2026-12-29' }), day1), false);
    assert.strictEqual(bonusOpenToday(user({ dailyBonusDay: '2026-12-29' }), at('2026-12-30T10:00:00Z')), true);
    assert.strictEqual(bonusOpenToday(user({ dailyBonus: 'off' }), day1), false);
    assert.strictEqual(bonusOpenToday(user({ dailyBonus: undefined }), day1), false);
    assert.strictEqual(bonusOpenToday(user({ tier: 2 }), day1), false);
    assert.strictEqual(bonusOpenToday(null, day1), false);
});

test('using it marks the day and counts it, and a second use the same day does nothing', async () => {
    const doc = user();
    const db = { collection: () => ({
        updateOne: async (filter, update) => {
            const match = doc.userId === filter.userId && doc.dailyBonus === filter.dailyBonus && doc.dailyBonusDay !== filter.dailyBonusDay.$ne;
            if (!match) return { modifiedCount: 0 };
            Object.assign(doc, update.$set);
            doc.dailyBonusUsed = (doc.dailyBonusUsed || 0) + update.$inc.dailyBonusUsed;
            return { modifiedCount: 1 };
        },
    }) };
    const day1 = at('2026-12-29T10:00:00Z');
    assert.strictEqual(await useDailyBonus(db, 7, day1), true);
    assert.strictEqual(await useDailyBonus(db, 7, day1), false);
    assert.strictEqual(await useDailyBonus(db, 7, at('2026-12-30T10:00:00Z')), true);
    assert.strictEqual(doc.dailyBonusDay, '2026-12-30');
    assert.strictEqual(doc.dailyBonusUsed, 2);
});

test('session gets the last bonus day for the on half only', () => {
    assert.strictEqual(bonusLastDay(user()), '2027-01-04');
    assert.strictEqual(bonusLastDay(user({ dailyBonus: 'off' })), null);
    assert.strictEqual(bonusLastDay({}), null);
});

test('snapshot counts each half: sign-ups, extra breakdowns used, came back', async () => {
    const { buildOnboarding } = require('../controllers/admin/snapshot');
    const now = new Date('2026-12-28T12:00:00Z');
    const DAY = 24 * 60 * 60 * 1000;
    const made = (days) => new Date(now.getTime() - days * DAY);
    const rows = {
        users: [
            { userId: 1, dateCreated: made(10), dailyBonus: 'on', dailyBonusUsed: 3 },
            { userId: 2, dateCreated: made(9), dailyBonus: 'on', hasUsedFreeTrial: true },
            { userId: 3, dateCreated: made(3), dailyBonus: 'off', tier: 2 },
            { userId: 4, dateCreated: made(2) },
        ],
        sentences: [{ userId: 1, dateCreated: made(8) }, { userId: 3, dateCreated: made(1) }],
        words: [],
        study_progress: [],
    };
    const db = { collection: (name) => ({ find: () => ({ toArray: async () => rows[name] || [] }) }) };
    const out = (await buildOnboarding(db, now))['30d'].byBonus;
    assert.deepStrictEqual(out.on, {
        signups: 2, cardTrials: 1, paying: 0, usedBonus: 1, bonusBreakdowns: 3,
        returned: { users: 2, cameBack: 1 }, fullWeek: { users: 2, cameBack: 1 },
    });
    assert.deepStrictEqual(out.off, {
        signups: 1, cardTrials: 0, paying: 1, usedBonus: 0, bonusBreakdowns: 0,
        returned: { users: 1, cameBack: 1 }, fullWeek: { users: 0, cameBack: 0 },
    });
});

test('quota check: past the weekly ones, the on half gets today\'s extra breakdown, others get the limit', async () => {
    process.env.OPENAI_API_KEY = process.env.OPENAI_API_KEY || 'test-key';
    process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'test-key';
    const { checkRateLimits } = require('../controllers/auth/submitSentence');
    const getPreviousSunday = require('../utils/getPreviousSunday');
    const dayAfter = new Date(Date.now() - 1.5 * 24 * 60 * 60 * 1000); // signed up yesterday or the day before
    const run = async (doc) => {
        const db = { collection: (name) => ({
            findOne: async () => (name === 'users' ? doc : { identifier: '7', identifierType: 'userId', weekSentences: 5, weekStartDate: getPreviousSunday() }),
            updateOne: async () => ({ modifiedCount: 1 }),
            insertOne: async () => ({}),
        }) };
        const req = { session: { user: { userId: 7 } }, headers: {}, socket: { remoteAddress: '1.1.1.1' } };
        return checkRateLimits(req, db);
    };
    const on = await run({ userId: 7, tier: 0, dailyBonus: 'on', dateCreated: dayAfter, remainingSentenceAnalyses: 0 });
    assert.strictEqual(on.hasQuota, true);
    assert.strictEqual(on.usedDailyBonus, true);
    const usedToday = await run({ userId: 7, tier: 0, dailyBonus: 'on', dateCreated: dayAfter, remainingSentenceAnalyses: 0, dailyBonusDay: new Date().toISOString().slice(0, 10) });
    assert.strictEqual(usedToday.hasQuota, false);
    assert.strictEqual(usedToday.message.type, 'rate_limit_exceeded');
    const off = await run({ userId: 7, tier: 0, dailyBonus: 'off', dateCreated: dayAfter, remainingSentenceAnalyses: 0 });
    assert.strictEqual(off.hasQuota, false);
    assert.strictEqual(off.usedDailyBonus, undefined);
});
