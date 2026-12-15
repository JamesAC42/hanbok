// Weekly free sentence analyses. Signed-out visitors get a smaller taste
// (tracked by IP) so that a free account, which unlocks the full allowance
// plus saving, is worth making.
// FREE_WEEKLY_SENTENCES is set in config/flags.production.env (5 until Dec 2026).
// The site's copy reads FREE_WEEKLY from app/src/lib/freePlan.js: change both.
const FREE_WEEKLY_SENTENCES = (() => {
    const value = parseInt(process.env.FREE_WEEKLY_SENTENCES, 10);
    return Number.isNaN(value) || value < 1 ? 5 : value;
})();

const anonWeeklySentences = () => {
    const value = parseInt(process.env.ANON_WEEKLY_SENTENCES, 10);
    if (Number.isNaN(value) || value < 0) return 3;
    return Math.min(value, FREE_WEEKLY_SENTENCES);
};

const weeklySentenceQuota = (identifierType) =>
    identifierType === 'ipAddress' ? anonWeeklySentences() : FREE_WEEKLY_SENTENCES;

const quotaExceededMessage = (identifierType) => {
    if (identifierType === 'ipAddress') {
        return {
            type: 'signup_required',
            message: `You've used your ${anonWeeklySentences()} free tries this week. Create a free account to get ${FREE_WEEKLY_SENTENCES} analyses a week and save every breakdown.`,
            remaining: 0
        };
    }
    return {
        type: 'rate_limit_exceeded',
        message: `You've used this week's ${FREE_WEEKLY_SENTENCES} free breakdowns. They come back on Sunday, or get unlimited breakdowns with Basic from $3.33 a month.`,
        remaining: 0
    };
};

module.exports = {
    FREE_WEEKLY_SENTENCES,
    anonWeeklySentences,
    weeklySentenceQuota,
    quotaExceededMessage
};
