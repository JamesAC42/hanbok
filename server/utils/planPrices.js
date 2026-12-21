// The list prices emails and limit messages quote. NEW_PLUS_PRICES (flags)
// switches new buyers to Plus only at $9.99 a month or $69.99 a year; Basic is
// no longer sold, but current subscribers keep the plan and price they have.
// Keep in step with PLAN_PRICES in app/src/lib/plans.js.
const { newPlusOn } = require('./stripeTestPrices');

const money = (amount) => `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

const planPrices = (env = process.env) => {
    const p = newPlusOn(env)
        ? { plusMonthly: 9.99, plusYearly: 69.99, basicForSale: false, basicMonthly: 4, basicYearly: 40 }
        : { plusMonthly: 10, plusYearly: 99, basicForSale: true, basicMonthly: 4, basicYearly: 40 };
    return {
        ...p,
        plusMonthlyLabel: money(p.plusMonthly),
        plusYearlyLabel: money(p.plusYearly),
        plusPerMonthLabel: money(Math.round((p.plusYearly / 12) * 100) / 100),
        basicYearlyLabel: money(p.basicYearly),
        basicPerMonthLabel: money(Math.round((p.basicYearly / 12) * 100) / 100),
    };
};

module.exports = { planPrices, money };
