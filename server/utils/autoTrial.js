// No-card Plus trial: new accounts start on Plus for PLUS_TRIAL_DAYS and drop
// back to Free when it ends, unless they subscribed in the meantime. OFF unless
// AUTO_TRIAL_ENABLED=true. Existing trials still expire if the flag is turned off.
const { plusTrialDays, trialDaysFor, isTrialEligible } = require('./plusTrial');
const { giftEndsAt, expireGifts, expireGiftIfDue, ON_GIFT_EXPR } = require('./giftPlus');

const DAY = 24 * 60 * 60 * 1000;
const SWEEP_INTERVAL_MS = 10 * 60 * 1000;

const isAutoTrialEnabled = (env = process.env) => env.AUTO_TRIAL_ENABLED === 'true' && plusTrialDays() > 0;

// TRIAL_STARTS_AT_FIRST_BREAKDOWN=true holds the trial back until the account's
// first sentence breakdown, so the 7 days run while someone is actually using
// Hanbok. Started at sign-up, a third of trials ran out with no breakdown at all.
const isTrialAtFirstBreakdown = (env = process.env) =>
    isAutoTrialEnabled(env) && env.TRIAL_STARTS_AT_FIRST_BREAKDOWN === 'true';

// Fields to merge into a brand-new user document.
const autoTrialFields = (now = new Date()) => {
    if (!isAutoTrialEnabled() || isTrialAtFirstBreakdown()) return {};
    return {
        tier: 2,
        autoTrial: { startedAt: now, endsAt: new Date(now.getTime() + plusTrialDays() * DAY) },
    };
};

// Returning free accounts get the same trial once, the next time they open
// Hanbok: anyone a week old or more who never had a trial or a subscription.
// Most accounts predate the no-card trial and never saw what Plus does. OFF
// unless RETURNING_TRIAL_ENABLED=true.
const RETURNING_MIN_AGE_DAYS = 7;
const isReturningTrialEnabled = (env = process.env) => env.RETURNING_TRIAL_ENABLED === 'true' && plusTrialDays() > 0;

const returningTrialFilter = (now) => ({
    tier: { $not: { $gt: 0 } },
    autoTrial: { $exists: false },
    'subscription.stripeSubscriptionId': { $exists: false },
    hasUsedFreeTrial: { $ne: true },
    dateCreated: { $lte: new Date(now.getTime() - RETURNING_MIN_AGE_DAYS * DAY) },
});

const isReturningTrialEligible = (user, now = new Date()) => !!user
    && !(user.tier > 0)
    && !user.autoTrial
    && !user.subscription?.stripeSubscriptionId
    && user.hasUsedFreeTrial !== true
    && !!user.dateCreated
    && now.getTime() - new Date(user.dateCreated).getTime() >= RETURNING_MIN_AGE_DAYS * DAY;

// Starts the returning-user trial if this user qualifies. Returns the user as it now is.
const startReturningTrialIfEligible = async (db, user, now = new Date()) => {
    if (!isReturningTrialEnabled() || !isReturningTrialEligible(user, now)) return user;
    const autoTrial = { startedAt: now, endsAt: new Date(now.getTime() + plusTrialDays() * DAY), source: 'returning' };
    const result = await db.collection('users').updateOne(
        { userId: user.userId, ...returningTrialFilter(now) },
        { $set: { tier: 2, autoTrial } }
    );
    return result.modifiedCount === 1 ? { ...user, tier: 2, autoTrial } : user;
};

// Never had a trial or a subscription (any account age).
const neverTrialedFilter = () => ({
    tier: { $not: { $gt: 0 } },
    autoTrial: { $exists: false },
    'subscription.stripeSubscriptionId': { $exists: false },
    hasUsedFreeTrial: { $ne: true },
});

// With TRIAL_STARTS_AT_FIRST_BREAKDOWN on, starts the trial after this user's
// first finished breakdown. Returns the trial, or null when none was started.
const startTrialAtFirstBreakdown = async (db, user, now = new Date()) => {
    if (!user?.userId || !trialWaitingDays(user)) return null;
    const autoTrial = { startedAt: now, endsAt: new Date(now.getTime() + plusTrialDays() * DAY), source: 'firstBreakdown' };
    const result = await db.collection('users').updateOne(
        { userId: user.userId, ...neverTrialedFilter() },
        { $set: { tier: 2, autoTrial } }
    );
    return result.modifiedCount === 1 ? autoTrial : null;
};

// Days of Plus waiting for this user's first breakdown, for the client; 0 when none.
const trialWaitingDays = (user) => {
    if (!isTrialAtFirstBreakdown() || !user) return 0;
    if (user.tier > 0 || user.autoTrial || user.subscription?.stripeSubscriptionId || user.hasUsedFreeTrial === true) return 0;
    return plusTrialDays();
};

// A trial that has run out, on an account that never subscribed.
const dueFilter = (now) => ({
    'autoTrial.endsAt': { $lte: now },
    'autoTrial.expiredAt': { $exists: false },
    'subscription.stripeSubscriptionId': { $exists: false },
    'lifetime.purchasedAt': { $exists: false },
});
const expireUpdate = (now) => ({ $set: { tier: 0, 'autoTrial.expiredAt': now } });

const expireAutoTrials = async (db, now = new Date()) => {
    const result = await db.collection('users').updateMany(dueFilter(now), expireUpdate(now));
    return result.modifiedCount || 0;
};

// Ends this user's trial right away if it is due, so the page they load is
// accurate without waiting for the sweep. Returns the user as it now is.
const expireIfDue = async (db, account, now = new Date()) => {
    // Free Plus from an invite (utils/giftPlus) runs out the same way.
    const user = await expireGiftIfDue(db, account, now);
    const trial = user?.autoTrial;
    if (!trial || trial.expiredAt || user.subscription?.stripeSubscriptionId || user.lifetime?.purchasedAt) return user;
    if (new Date(trial.endsAt) > now) return user;
    await db.collection('users').updateOne({ userId: user.userId, ...dueFilter(now) }, expireUpdate(now));
    return { ...user, tier: 0, autoTrial: { ...trial, expiredAt: now } };
};

// When the running trial ends, for the client; null when there is none.
const trialEndsAt = (user) => {
    const trial = user?.autoTrial;
    if (!trial || trial.expiredAt || user.subscription?.stripeSubscriptionId || user.lifetime?.purchasedAt) return null;
    return trial.endsAt;
};

// Subscribing during the trial keeps the days left: checkout starts the
// subscription as a Stripe trial ending when this one would have, so nobody
// loses free days by paying early. Stripe Checkout needs trial_end at least 48
// hours out, so with less left than that they're simply charged now. The same
// goes for free Plus earned by inviting a friend (utils/giftPlus).
const MIN_CARRY_OVER_MS = 49 * 60 * 60 * 1000;
const carryOverTrialEnd = (user, now = Date.now()) => {
    const endsAt = trialEndsAt(user) || giftEndsAt(user);
    if (!endsAt) return null;
    const end = new Date(endsAt);
    return end.getTime() - now >= MIN_CARRY_OVER_MS ? end : null;
};

// When this account's trial ran out without a subscription; null otherwise.
const trialEndedAt = (user) => {
    const trial = user?.autoTrial;
    if (!trial?.expiredAt || user.subscription?.stripeSubscriptionId || user.tier > 0) return null;
    return trial.expiredAt;
};

// Paid tier from a real subscription, not a running trial or a free month from
// an invite. Use these anywhere tier > 0 is read as "paying" (admin stats,
// affiliates, the snapshot).
const isPaying = (user) => user?.tier > 0 && !trialEndsAt(user) && !giftEndsAt(user);
const missing = (field) => ({ $eq: [{ $type: field }, 'missing'] });
const ON_TRIAL_EXPR = { $and: [
    { $not: [missing('$autoTrial.endsAt')] },
    missing('$autoTrial.expiredAt'),
    missing('$subscription.stripeSubscriptionId'),
    missing('$lifetime.purchasedAt'),
] };
// Plus without paying: a no-card trial or a free month from an invite.
const ON_FREE_PLUS_EXPR = { $or: [ON_TRIAL_EXPR, ON_GIFT_EXPR] };
const PAYING_EXPR = { $and: [{ $gt: ['$tier', 0] }, { $not: [ON_FREE_PLUS_EXPR] }] };
// Fields isPaying needs in a projection.
const PAYING_PROJECTION = { tier: 1, autoTrial: 1, giftPlus: 1, 'subscription.stripeSubscriptionId': 1, 'subscription.status': 1, 'lifetime.purchasedAt': 1 };

const startAutoTrialExpiry = (getDb) => {
    const tick = () => {
        expireAutoTrials(getDb())
            .then((count) => { if (count) console.log(`Auto trial: ${count} trial(s) ended`); })
            .catch((error) => console.error('Auto trial expiry failed:', error.message));
        expireGifts(getDb())
            .then((count) => { if (count) console.log(`Invite months: ${count} ended`); })
            .catch((error) => console.error('Invite month expiry failed:', error.message));
    };
    tick();
    const timer = setInterval(tick, SWEEP_INTERVAL_MS);
    timer.unref?.();
    return timer;
};

// Card-required trial: with the no-card trial off (AUTO_TRIAL_ENABLED not true),
// accounts that never had a trial or a subscription can start PLUS_TRIAL_DAYS
// (INVITE_TRIAL_DAYS when a friend invited them) of Plus through Stripe Checkout
// (card taken, charged when it ends). 0 when not.
const cardTrialDays = (user, env = process.env) => {
    if (isAutoTrialEnabled(env) || !user) return 0;
    return isTrialEligible(user) ? trialDaysFor(user) : 0;
};

module.exports = {
    cardTrialDays,
    isAutoTrialEnabled, autoTrialFields, expireAutoTrials, expireIfDue, trialEndsAt, trialEndedAt, carryOverTrialEnd, startAutoTrialExpiry,
    isReturningTrialEnabled, isReturningTrialEligible, returningTrialFilter, startReturningTrialIfEligible,
    isTrialAtFirstBreakdown, startTrialAtFirstBreakdown, trialWaitingDays,
    isPaying, ON_TRIAL_EXPR, ON_FREE_PLUS_EXPR, PAYING_EXPR, PAYING_PROJECTION,
};
