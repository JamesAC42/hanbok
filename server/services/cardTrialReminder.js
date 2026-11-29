// Reminder email for the card-required Plus trial (Stripe Checkout with
// trial_period_days). Stripe fires customer.subscription.trial_will_end three
// days before the trial ends; handleWebhook calls sendCardTrialReminder then.
// It's an account email about an upcoming charge, so it goes out even to people
// who opted out of marketing emails. Sent at most once per account.

const REMINDER_DAYS = 3; // Stripe's trial_will_end notice

const formatDate = (date) => date.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
});

// "$10 a month" from the subscription's price, or null when a discount means
// the first charge isn't the list price.
const chargeText = (subscription) => {
    const hasDiscount = !!subscription.discount || (Array.isArray(subscription.discounts) && subscription.discounts.length > 0);
    const price = subscription.items?.data?.[0]?.price;
    if (hasDiscount || !price || typeof price.unit_amount !== 'number') return null;
    const amount = (price.unit_amount / 100).toFixed(2).replace(/\.00$/, '');
    const interval = price.recurring?.interval;
    return interval ? `$${amount} a ${interval}` : `$${amount}`;
};

// Why this subscription gets no reminder, or null.
const skipReason = (user, subscription) => {
    if (!user) return 'no-user';
    if (!user.email || typeof user.email !== 'string') return 'no-email';
    if (subscription.status !== 'trialing' || !subscription.trial_end) return 'not-trialing';
    if (subscription.cancel_at_period_end || subscription.cancel_at) return 'cancelling';
    if (user.trialEmails && user.trialEmails.cardTrialEnding) return 'already-sent';
    return null;
};

const defaultSend = () => {
    const { createTransporter } = require('../utils/emailService');
    const transporter = createTransporter();
    return (mail) => transporter.sendMail({ from: `"Hanbok Study" <${process.env.EMAIL_USER}>`, ...mail });
};

const sendCardTrialReminder = async ({ db, subscription, send, secret, env = process.env, now = new Date() }) => {
    const { getUnsubscribeSecret, renderEmail } = require('./lifecycleEmails');
    const unsubSecret = secret || getUnsubscribeSecret(env);
    if (env.EMAIL_ENABLED !== 'true' || !unsubSecret) return 'disabled';

    const users = db.collection('users');
    const user = await users.findOne({ 'subscription.stripeSubscriptionId': subscription.id });
    const skip = skipReason(user, subscription);
    if (skip) return skip;

    // Claim first so a retried webhook can't send twice
    const claim = await users.updateOne(
        { userId: user.userId, 'trialEmails.cardTrialEnding': { $exists: false } },
        { $set: { 'trialEmails.cardTrialEnding': now } },
    );
    if (!claim.modifiedCount) return 'already-sent';

    try {
        const mail = renderEmail('cardTrialEnding', {
            name: user.name,
            userId: user.userId,
            secret: unsubSecret,
            data: { endsAt: new Date(subscription.trial_end * 1000), charge: chargeText(subscription) },
        });
        await (send || defaultSend())({ to: user.email, ...mail });
        return 'sent';
    } catch (error) {
        // Release the claim so a retried webhook can try again
        await users.updateOne({ userId: user.userId }, { $unset: { 'trialEmails.cardTrialEnding': '' } });
        throw error;
    }
};

module.exports = { REMINDER_DAYS, formatDate, chargeText, skipReason, sendCardTrialReminder };
