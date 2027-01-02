process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
const test = require('node:test');
const assert = require('node:assert');
const { nextLineFields } = require('../utils/nextLine');

test('no field while the split is off, half and half while it is on, all on staging', () => {
    assert.deepStrictEqual(nextLineFields({}), {});
    assert.deepStrictEqual(nextLineFields({ NEXT_LINE_TEST: 'false' }), {});
    assert.deepStrictEqual(nextLineFields({ NEXT_LINE_TEST: 'true' }, () => 0.2), { nextLine: 'on' });
    assert.deepStrictEqual(nextLineFields({ NEXT_LINE_TEST: 'true' }, () => 0.7), { nextLine: 'off' });
    assert.deepStrictEqual(nextLineFields({ NEXT_LINE_TEST: 'all' }, () => 0.7), { nextLine: 'on' });
});

test('snapshot counts each half: a sentence of their own within a day of signing up, and came back', async () => {
    const { buildOnboarding } = require('../controllers/admin/snapshot');
    const now = new Date('2027-01-20T12:00:00Z');
    const HOUR = 60 * 60 * 1000;
    const made = (days, hours = 0) => new Date(now.getTime() - days * 24 * HOUR + hours * HOUR);
    const rows = {
        users: [
            { userId: 1, dateCreated: made(10), nextLine: 'on' },
            { userId: 2, dateCreated: made(10), nextLine: 'on', hasUsedFreeTrial: true },
            { userId: 3, dateCreated: made(3), nextLine: 'on' },
            { userId: 4, dateCreated: made(3), nextLine: 'off' },
            { userId: 5, dateCreated: made(3) },
        ],
        sentences: [
            { userId: 1, text: '내가 찾은 문장', dateCreated: made(10, 1) }, // their own
            { userId: 1, text: '또 왔어요', dateCreated: made(8) }, // came back
            { userId: 2, text: '보고 싶어요', dateCreated: made(10, 1) }, // one of ours
            { userId: 3, text: '가입 전 문장', dateCreated: made(3, -0.5) }, // before signing up
            { userId: 3, text: '이틀 뒤 문장', dateCreated: made(1) }, // later than the first day
            { userId: 4, text: '내 문장이에요', dateCreated: made(3, 2) },
            { userId: 5, text: '내 문장이에요', dateCreated: made(3, 2) },
        ],
        words: [],
        study_progress: [],
    };
    const asked = [];
    const db = { collection: (name) => ({
        find: () => ({ toArray: async () => rows[name] || [] }),
        aggregate: (pipeline) => {
            asked.push(...pipeline[0].$match.text.$in);
            return { toArray: async () => [{ _id: { text: '보고 싶어요', userId: 2 }, n: 1 }, { _id: { text: '보고 싶어요', userId: 90 }, n: 2 }] };
        },
    }) };
    const out = (await buildOnboarding(db, now))['30d'].byNextLine;
    assert.deepStrictEqual(out.on, {
        signups: 3, ranOwn: 1, cardTrials: 1, paying: 0, returned: { users: 3, cameBack: 2 }, fullWeek: { users: 2, cameBack: 1 },
    });
    assert.deepStrictEqual(out.off, {
        signups: 1, ranOwn: 1, cardTrials: 0, paying: 0, returned: { users: 1, cameBack: 0 }, fullWeek: { users: 0, cameBack: 0 },
    });
    assert.deepStrictEqual(asked.sort(), ['내 문장이에요', '내가 찾은 문장', '보고 싶어요'].sort()); // only what the split needs
    assert.ok(!/문장|userId/.test(JSON.stringify(out)));
});
