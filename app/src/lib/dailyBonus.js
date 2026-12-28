// Daily extra breakdown split (server utils/dailyBonus, Dec 2026): free
// accounts in the 'on' half get one more free breakdown on each new day of
// their first week, once the weekly ones are used. The session carries the
// half (dailyBonus) and the last day with an extra one (dailyBonusLastDay, UTC).

// The account's half, or null for accounts made outside the test
export const bonusHalf = (user) => (user?.dailyBonus === 'on' || user?.dailyBonus === 'off' ? user.dailyBonus : null);

// There is an extra breakdown tomorrow (UTC day, as the server counts it)
export const bonusTomorrow = (user, now = new Date()) => {
    if (bonusHalf(user) !== 'on' || !user.dailyBonusLastDay || (user.tier || 0) > 0) return false;
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return tomorrow <= user.dailyBonusLastDay;
};
