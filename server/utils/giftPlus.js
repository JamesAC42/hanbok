// Free Plus with an end date for accounts without a plan: the month someone
// earns by inviting a friend (services/inviteRewards). No card and nothing to
// cancel. It is not a trial (utils/autoTrial): it sends no trial emails, gives
// no trial-end discount, and the account can still start the card trial once it
// is over. It is not paying either, so isPaying and the metrics leave it out.
//
// users.giftPlus = {
//   startedAt, endsAt, source: 'invite',
//   grants: [invite _id]   months already added, so none is added twice
//   expiredAt              set when it ran out and the account went back to Free
// }
const DAY = 24 * 60 * 60 * 1000;
const GIFT_DAYS = 30;

// Our record says a plan is billing, or will once a trial or a failed charge is settled.
const LIVE_STATUSES = ['active', 'trialing', 'past_due'];
const hasPlanOnRecord = (user) => !!user?.subscription?.stripeSubscriptionId
    && LIVE_STATUSES.includes(user.subscription.status);

// When the running gift ends; null when there is none, or when a plan or
// Lifetime Plus has taken over.
const giftEndsAt = (user) => {
    const gift = user?.giftPlus;
    if (!gift?.endsAt || gift.expiredAt || user.lifetime?.purchasedAt || hasPlanOnRecord(user)) return null;
    return gift.endsAt;
};

// The tier an account falls back to when its plan ends: Plus while gift days are left.
const tierWithoutPlan = (user, now = new Date()) => {
    const gift = user?.giftPlus;
    return gift?.endsAt && !gift.expiredAt && new Date(gift.endsAt) > now ? 2 : 0;
};

// Adds GIFT_DAYS of Plus, after any gift days still left. Returns the new end
// date. The same grantId never adds days twice: the second call returns the
// end date the account already has.
const addGiftDays = async (db, user, grantId, now = new Date(), days = GIFT_DAYS) => {
    const running = giftEndsAt(user);
    const from = running && new Date(running) > now ? new Date(running) : now;
    const endsAt = new Date(from.getTime() + days * DAY);
    const result = await db.collection('users').updateOne(
        { userId: user.userId, 'giftPlus.grants': { $ne: grantId } },
        {
            $set: {
                tier: 2,
                'giftPlus.source': 'invite',
                'giftPlus.startedAt': running ? user.giftPlus.startedAt : now,
                'giftPlus.endsAt': endsAt,
            },
            $unset: { 'giftPlus.expiredAt': '' },
            $push: { 'giftPlus.grants': grantId },
        }
    );
    if (result.modifiedCount === 1) return endsAt;
    const fresh = await db.collection('users').findOne({ userId: user.userId });
    return fresh?.giftPlus?.endsAt || null;
};

const dueFilter = (now) => ({ 'giftPlus.endsAt': { $lte: now }, 'giftPlus.expiredAt': { $exists: false } });
// Someone who subscribed or bought Lifetime during the gift keeps their tier.
const PLAN_FILTER = { $or: [
    { 'lifetime.purchasedAt': { $exists: true } },
    { 'subscription.stripeSubscriptionId': { $exists: true }, 'subscription.status': { $in: LIVE_STATUSES } },
] };

const expireGifts = async (db, now = new Date()) => {
    const users = db.collection('users');
    await users.updateMany({ ...dueFilter(now), ...PLAN_FILTER }, { $set: { 'giftPlus.expiredAt': now } });
    const result = await users.updateMany(dueFilter(now), { $set: { tier: 0, 'giftPlus.expiredAt': now } });
    return result.modifiedCount || 0;
};

// Ends this user's gift right away if it is due, so the page they load is right
// without waiting for the sweep. Returns the user as it now is.
const expireGiftIfDue = async (db, user, now = new Date()) => {
    const endsAt = giftEndsAt(user);
    if (!endsAt || new Date(endsAt) > now) return user;
    await db.collection('users').updateOne(
        { userId: user.userId, ...dueFilter(now) },
        { $set: { tier: 0, 'giftPlus.expiredAt': now } }
    );
    return { ...user, tier: 0, giftPlus: { ...user.giftPlus, expiredAt: now } };
};

// giftEndsAt as an aggregation expression: true while gift Plus is running.
const missing = (field) => ({ $eq: [{ $type: field }, 'missing'] });
const ON_GIFT_EXPR = { $and: [
    { $not: [missing('$giftPlus.endsAt')] },
    missing('$giftPlus.expiredAt'),
    missing('$lifetime.purchasedAt'),
    { $not: [{ $and: [
        { $not: [missing('$subscription.stripeSubscriptionId')] },
        { $in: ['$subscription.status', LIVE_STATUSES] },
    ] }] },
] };

module.exports = {
    GIFT_DAYS, LIVE_STATUSES, hasPlanOnRecord, giftEndsAt, tierWithoutPlan, addGiftDays,
    expireGifts, expireGiftIfDue, ON_GIFT_EXPR,
};
