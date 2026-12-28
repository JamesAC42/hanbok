import test from 'node:test';
import assert from 'node:assert';
import { bonusHalf, bonusTomorrow } from '../src/lib/dailyBonus.js';

const on = { dailyBonus: 'on', dailyBonusLastDay: '2027-01-04', tier: 0 };

test('bonusHalf: on, off, or null outside the test', () => {
    assert.strictEqual(bonusHalf(on), 'on');
    assert.strictEqual(bonusHalf({ dailyBonus: 'off' }), 'off');
    assert.strictEqual(bonusHalf({ dailyBonus: null }), null);
    assert.strictEqual(bonusHalf(null), null);
});

test('bonusTomorrow: only the on half, only while tomorrow is a bonus day, never on a paid plan', () => {
    assert.strictEqual(bonusTomorrow(on, new Date('2026-12-28T21:00:00Z')), true);
    assert.strictEqual(bonusTomorrow(on, new Date('2027-01-03T23:30:00Z')), true); // tomorrow = last day
    assert.strictEqual(bonusTomorrow(on, new Date('2027-01-04T10:00:00Z')), false);
    assert.strictEqual(bonusTomorrow({ ...on, dailyBonus: 'off' }, new Date('2026-12-28T21:00:00Z')), false);
    assert.strictEqual(bonusTomorrow({ ...on, tier: 2 }, new Date('2026-12-28T21:00:00Z')), false);
});
