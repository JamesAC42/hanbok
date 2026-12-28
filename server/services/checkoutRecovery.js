// "Your free days are still here" email for an abandoned trial checkout.
// Trial Checkout sessions expire after RECOVERY_AFTER_MINUTES (see
// createCheckoutSession); Stripe then fires checkout.session.expired and
// handleWebhook calls sendCheckoutRecovery. One email per account, ever, and
// only while the account can still start the trial. It's a marketing email, so
// the marketing opt-out applies.

const RECOVERY_AFTER_MINUTES = 120;

// Why this expired session gets no email, or null.
const skipReason = (user, session, isTrialEligible) => {
    if (!session || session.metadata?.trial !== 'true' || session.metadata?.autoTrialCarryOver === 'true') return 'not-trial';
    if (!user) return 'no-user';
    if (!user.email || typeof user.email !== 'string') return 'no-email';
    if (user.emailPrefs && user.emailPrefs.marketing === false) return 'unsubscribed';
    if (user.subscription?.stripeSubscriptionId || user.tier > 0) return 'subscribed';
    if (!isTrialEligible(user)) return 'not-eligible';
    if (user.trialEmails && user.trialEmails.checkoutRecovery) return 'already-sent';
    return null;
};

const defaultSend = () => {
    const { createTransporter } = require('../utils/emailService');
    const transporter = createTransporter();
    return (mail) => transporter.sendMail({ from: `"Hanbok Study" <${process.env.EMAIL_USER}>`, ...mail });
};

const sendCheckoutRecovery = async ({ db, session, send, secret, env = process.env, now = new Date() }) => {
    const { getUnsubscribeSecret, renderEmail } = require('./lifecycleEmails');
    const { isTrialEligible, trialDaysFor } = require('../utils/plusTrial');
    const unsubSecret = secret || getUnsubscribeSecret(env);
    if (env.EMAIL_ENABLED !== 'true' || !unsubSecret) return 'disabled';

    const users = db.collection('users');
    const userId = parseInt(session?.client_reference_id, 10);
    const user = Number.isNaN(userId) ? null : await users.findOne({ userId });
    const skip = skipReason(user, session, isTrialEligible);
    if (skip) return skip;

    // Claim first so a retried webhook can't send twice
    const claim = await users.updateOne(
        { userId: user.userId, 'trialEmails.checkoutRecovery': { $exists: false } },
        { $set: { 'trialEmails.checkoutRecovery': now } },
    );
    if (!claim.modifiedCount) return 'already-sent';

    try {
        const mail = renderEmail('checkoutRecovery', {
            name: user.name,
            userId: user.userId,
            secret: unsubSecret,
            data: { days: trialDaysFor(user) },
        });
        await (send || defaultSend())({ to: user.email, ...mail });
        return 'sent';
    } catch (error) {
        // Release the claim so a retried webhook can try again
        await users.updateOne({ userId: user.userId }, { $unset: { 'trialEmails.checkoutRecovery': '' } });
        throw error;
    }
};

module.exports = { RECOVERY_AFTER_MINUTES, skipReason, sendCheckoutRecovery };
