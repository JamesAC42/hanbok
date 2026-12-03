// Finishing a Lifetime Plus checkout. Safe to run again for the same session:
// Stripe resends checkout.session.completed until we answer 2xx, so a failure
// to stop the buyer's old subscription throws (the webhook answers 500) and the
// whole thing is retried. Lifetime is granted and the purchase recorded once;
// only the old-plan step repeats. Each failure is saved on the user as
// lifetime.stopFailed, which the metrics snapshot lists for the admin.
const { lifetimeUpdate, subscriptionAfterLifetime } = require('./lifetime');

const STOP_RETRY_DELAYS_MS = [0, 500, 2000];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Cancels a trial now, or stops a paid plan renewing. Returns what it did
// ('cancel', 'cancelAtPeriodEnd' or 'none'); throws once every try failed.
const stopOldSubscription = async ({ stripe, subscriptionId, delays = STOP_RETRY_DELAYS_MS, sleep = wait }) => {
    let lastError = null;
    for (const delay of delays) {
        if (delay) await sleep(delay);
        try {
            const subscription = await stripe.subscriptions.retrieve(subscriptionId);
            const action = subscriptionAfterLifetime(subscription);
            if (action === 'cancel') await stripe.subscriptions.cancel(subscriptionId);
            if (action === 'cancelAtPeriodEnd') await stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true });
            return action || 'none';
        } catch (error) {
            lastError = error;
        }
    }
    throw lastError || new Error('Could not stop subscription');
};

const grantLifetime = async ({ db, stripe, user, session, now = new Date(), delays, sleep }) => {
    const users = db.collection('users');

    // 1. Lifetime, once. A replay finds lifetime already set and changes nothing.
    await users.updateOne(
        { userId: user.userId, 'lifetime.purchasedAt': { $exists: false } },
        { $set: lifetimeUpdate(session, now) }
    );

    // 2. One purchase record per checkout session.
    await db.collection('transactions').updateOne(
        { sessionId: session.id },
        { $setOnInsert: {
            userId: user.userId,
            sessionId: session.id,
            priceId: session.metadata?.priceId || null,
            amount: session.amount_total,
            currency: session.currency,
            status: session.payment_status,
            lifetime: true,
            dateCreated: now,
        } },
        { upsert: true }
    );

    // 3. Stop the old plan so they aren't billed again.
    const subscriptionId = user.subscription?.stripeSubscriptionId;
    if (!subscriptionId || user.subscription?.status === 'cancelled') return { oldSubscription: null };
    try {
        const action = await stopOldSubscription({ stripe, subscriptionId, delays, sleep });
        await users.updateOne(
            { userId: user.userId },
            { $set: { 'lifetime.oldSubscription': { id: subscriptionId, action, at: now } }, $unset: { 'lifetime.stopFailed': '' } }
        );
        console.log(`Lifetime for user ${user.userId}: subscription ${subscriptionId} ${action}`);
        return { oldSubscription: action };
    } catch (error) {
        await users.updateOne(
            { userId: user.userId },
            {
                $set: { 'lifetime.stopFailed': { subscriptionId, error: error.message, at: now } },
                $inc: { 'lifetime.stopFailures': 1 },
            }
        );
        console.error(`[ADMIN] Lifetime for user ${user.userId}: could not stop subscription ${subscriptionId}; Stripe will retry the webhook:`, error.message);
        throw error;
    }
};

// Lifetime buyers whose old subscription still needs stopping, for the admin.
const lifetimeNeedsAttention = (db) => db.collection('users').find(
    { 'lifetime.stopFailed': { $exists: true } },
    { projection: { _id: 0, userId: 1, 'lifetime.stopFailed': 1, 'lifetime.stopFailures': 1 } }
).toArray().then((rows) => rows.map((u) => ({
    userId: u.userId,
    subscriptionId: u.lifetime.stopFailed.subscriptionId,
    error: u.lifetime.stopFailed.error,
    lastFailedAt: u.lifetime.stopFailed.at,
    failures: u.lifetime.stopFailures || 1,
})));

module.exports = { stopOldSubscription, grantLifetime, lifetimeNeedsAttention, STOP_RETRY_DELAYS_MS };
