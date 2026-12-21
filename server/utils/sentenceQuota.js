// Weekly free sentence analyses. Signed-out visitors get a smaller taste
// (tracked by IP) so that a free account, which unlocks the full allowance
// plus saving, is worth making.
// FREE_WEEKLY_SENTENCES is set in config/flags.production.env (5 until Dec 2026).
// The site's copy reads FREE_WEEKLY from app/src/lib/freePlan.js: change both.
const { planPrices } = require('./planPrices');
const FREE_WEEKLY_SENTENCES = (() => {
    const value = parseInt(process.env.FREE_WEEKLY_SENTENCES, 10);
    return Number.isNaN(value) || value < 1 ? 5 : value;
})();

const anonWeeklySentences = () => {
    const value = parseInt(process.env.ANON_WEEKLY_SENTENCES, 10);
    if (Number.isNaN(value) || value < 0) return 3;
    return Math.min(value, FREE_WEEKLY_SENTENCES);
};

// A try started from one of our pages (a phrase page's "Break this down", a
// landing demo) shows its breakdown even after the signed-out tries are used,
// so the sign-up ask sits under a result instead of in front of nothing.
// ANON_PAGE_EXTRA more a week, then the usual wall.
const anonPageExtra = () => {
    const value = parseInt(process.env.ANON_PAGE_EXTRA, 10);
    return Number.isNaN(value) || value < 0 ? 3 : value;
};

const weeklySentenceQuota = (identifierType, { fromPage = false } = {}) => {
    if (identifierType !== 'ipAddress') return FREE_WEEKLY_SENTENCES;
    return anonWeeklySentences() + (fromPage ? anonPageExtra() : 0);
};

// A new account takes over its IP's count this week, but no more than the
// signed-out allowance: page tries past it never eat into the account's own.
const carriedWeekSentences = (count) => Math.min(Number(count) || 0, anonWeeklySentences());

const quotaExceededMessage = (identifierType) => {
    if (identifierType === 'ipAddress') {
        return {
            type: 'signup_required',
            message: `You've used your ${anonWeeklySentences() === 1 ? 'free try' : `${anonWeeklySentences()} free tries`} this week. Create a free account to get ${FREE_WEEKLY_SENTENCES} analyses a week and save every breakdown.`,
            remaining: 0
        };
    }
    return {
        type: 'rate_limit_exceeded',
        message: `You've used this week's ${FREE_WEEKLY_SENTENCES} free breakdowns. They come back on Sunday, or get unlimited breakdowns with ${planPrices().basicForSale ? `Basic from ${planPrices().basicPerMonthLabel}` : `Plus from ${planPrices().plusPerMonthLabel}`} a month.`,
        remaining: 0
    };
};

module.exports = {
    FREE_WEEKLY_SENTENCES,
    anonWeeklySentences,
    anonPageExtra,
    weeklySentenceQuota,
    carriedWeekSentences,
    quotaExceededMessage
};
