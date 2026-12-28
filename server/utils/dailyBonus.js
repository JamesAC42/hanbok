// Split test (Dec 2026): one extra free breakdown on each new day of a free
// account's first week, once the weekly ones are used up. Of 88 sign-ups from
// Dec 21 to 27, 5 came back on another day, nearly every return was to break
// down a sentence, and people who ran 4+ breakdowns on day one came back far
// more often (32% vs 8-12%). The free 3 are often gone on the first day, so the
// second visit hits the limit. Each new account gets dailyBonus 'on' or 'off'
// at creation, drawn apart from signupSheet, and kept on the user so week-1
// return, card trials and payers can be read per half (snapshot
// onboarding.byBonus). DAILY_BONUS_TEST=true in the flags turns the split on;
// accounts made while it is off get no field (= no bonus).
const DAY = 24 * 60 * 60 * 1000;
// Bonus days count from the day after sign-up (UTC days), so day 1 to day 7
const BONUS_DAYS = 7;

const dailyBonusFields = (env = process.env, rand = Math.random) => (
    env.DAILY_BONUS_TEST === 'true' ? { dailyBonus: rand() < 0.5 ? 'on' : 'off' } : {}
);

const utcDay = (d) => Math.floor(new Date(d).getTime() / DAY);
const dayKey = (now) => new Date(now).toISOString().slice(0, 10);
const inWindow = (user, day) => {
    const n = day - utcDay(user.dateCreated);
    return n >= 1 && n <= BONUS_DAYS;
};
const onFree = (user) => !!user && user.dailyBonus === 'on' && !!user.dateCreated && !((user.tier || 0) > 0);

// Today's extra breakdown is still there (asked only once the weekly ones are gone)
const bonusOpenToday = (user, now = new Date()) => (
    onFree(user) && inWindow(user, utcDay(now)) && user.dailyBonusDay !== dayKey(now)
);

// Mark today's extra breakdown as used, after the breakdown went through.
// Returns true when this call used it.
const useDailyBonus = async (db, userId, now = new Date()) => {
    const day = dayKey(now);
    const result = await db.collection('users').updateOne(
        { userId, dailyBonus: 'on', dailyBonusDay: { $ne: day } },
        { $set: { dailyBonusDay: day }, $inc: { dailyBonusUsed: 1 } },
    );
    return result.modifiedCount === 1;
};

// For the session: the last day with an extra breakdown, so the app can tell
// whether there is one tomorrow without a call
const bonusLastDay = (user) => (
    user?.dailyBonus === 'on' && user.dateCreated
        ? dayKey((utcDay(user.dateCreated) + BONUS_DAYS) * DAY)
        : null
);

module.exports = { dailyBonusFields, bonusOpenToday, useDailyBonus, bonusLastDay, BONUS_DAYS };
