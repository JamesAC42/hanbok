process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
const test = require('node:test');
const assert = require('node:assert');
const { scorecardFrom } = require('../controllers/admin/snapshot');

// 9 AM in New York on Dec 22 = 14:00 UTC.
const now = new Date('2026-12-22T14:00:00Z');

test('scorecard counts each day in New York time and sums the last 7 whole days', () => {
    const out = scorecardFrom({
        now,
        signupDays: [{ day: '2026-12-21', signups: 9 }, { day: '2026-12-15', signups: 4 }, { day: '2026-12-14', signups: 50 }, { day: '2026-12-22', signups: 2 }],
        trialStarts: [
            { at: new Date('2026-12-22T03:00:00Z') }, // 10 PM Dec 21 in New York
            { at: new Date('2026-12-20T15:00:00Z') },
        ],
        recentPayers: [
            { firstPaidAt: new Date('2026-12-21T18:00:00Z'), monthly: 999, fromTrial: true },
            { firstPaidAt: new Date('2026-12-16T12:00:00Z'), monthly: 417, fromTrial: false },
            { firstPaidAt: new Date('2026-12-01T12:00:00Z'), monthly: 500, fromTrial: false },
        ],
    });
    assert.strictEqual(out.today, '2026-12-22');
    assert.strictEqual(out.days.length, 14);
    const yesterday = out.days[out.days.length - 2];
    assert.deepStrictEqual(yesterday, { day: '2026-12-21', signups: 9, cardTrials: 1, newPayers: 1, newPayersFromTrial: 1, newPayerMonthly: 999 });
    assert.deepStrictEqual(out.last7, { from: '2026-12-15', to: '2026-12-21', signups: 13, cardTrials: 2, newPayers: 2, avgNewPayerMonthly: 708 });
});

test('no new payers gives no average price', () => {
    const out = scorecardFrom({ now });
    assert.strictEqual(out.last7.newPayers, 0);
    assert.strictEqual(out.last7.avgNewPayerMonthly, null);
});
