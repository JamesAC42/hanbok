// A card trial that costs a small amount today instead of $0 (Dec 20 test).
// PAID_TRIAL_CENTS=0 (or unset) turns it off: checkouts asking for it get
// the normal $0 trial. The client's copy says $1 (app/src/components/CardTrialOffer.jsx).
const paidTrialCents = (env = process.env) => {
    const value = parseInt(env.PAID_TRIAL_CENTS, 10);
    return Number.isNaN(value) || value < 0 ? 0 : Math.min(value, 500);
};

const paidTrialLineItem = (cents, days) => ({
    price_data: {
        currency: 'usd',
        unit_amount: cents,
        product_data: { name: `First ${days} days of Hanbok Plus` },
    },
    quantity: 1,
});

// Shown above the Stripe pay button (the reminder email goes out 3 days before the end).
const REMINDER_DAYS = 3;
const paidTrialCheckoutMessage = (cents, days) => `$${(cents / 100).toFixed(2)} today covers your ${days}-day trial. `
    + (days > REMINDER_DAYS ? `We'll email you ${REMINDER_DAYS} days before it ends, and you` : 'You')
    + ' can cancel anytime from your Hanbok profile.';

module.exports = { paidTrialCents, paidTrialLineItem, paidTrialCheckoutMessage };
