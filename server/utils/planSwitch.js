// Changing the plan of someone who already pays, instead of selling them a
// second subscription. Before this, buying yearly (or Plus) from /pricing
// started a new subscription and left the old one billing, so a payer who
// wanted yearly paid twice. Now checkout refuses while a subscription is live
// (createCheckoutSession answers 409 has_subscription) and the site offers
// the switch: the same subscription moves to the new price, and Stripe
// charges the difference today (the unused part of the old plan is taken off).
const { resolvePrice, livePriceId } = require('./stripeTestPrices');

const SUBSCRIPTION_PRICES = {
    price_1R94kODv6kE7Gata9Zwzvvom: { plan: 'Basic', interval: 'month' },
    price_1Rjh9EDv6kE7GataEdXl4ICx: { plan: 'Basic', interval: 'year' },
    price_1QtBf2Dv6kE7Gatasq6pq1Tc: { plan: 'Plus', interval: 'month' },
    price_1RjhBODv6kE7GatajkAfu5cB: { plan: 'Plus', interval: 'year' },
};

// Statuses that still bill (or will, after a trial or a failed charge's retries).
const LIVE = new Set(['active', 'trialing', 'past_due']);

// The user's Stripe subscription if it is still live, otherwise null. Our
// record can be stale, so Stripe decides.
const liveSubscriptionFor = async (stripe, user) => {
    const id = user?.subscription?.stripeSubscriptionId;
    if (!id) return null;
    try {
        const sub = await stripe.subscriptions.retrieve(id);
        return sub && LIVE.has(sub.status) ? sub : null;
    } catch (error) {
        // Deleted, or from the other Stripe mode (staging reading a live ID)
        if (error?.code === 'resource_missing' || error?.statusCode === 404) return null;
        throw error;
    }
};

const describePrice = (price) => {
    const known = SUBSCRIPTION_PRICES[livePriceId(price)];
    return {
        plan: known?.plan || price?.nickname || 'your plan',
        interval: price?.recurring?.interval || known?.interval || 'month',
        amount: price?.unit_amount ?? null,
    };
};

// What a switch to priceId would do, or { ok: false, reason } when it can't
// happen: 'none' (no live subscription), 'unknown' (not a plan price),
// 'same' (already on it), 'past_due' (a charge is failing: fix the card first).
const planSwitch = async (stripe, user, priceId) => {
    if (!SUBSCRIPTION_PRICES[priceId]) return { ok: false, reason: 'unknown' };
    const sub = await liveSubscriptionFor(stripe, user);
    if (!sub) return { ok: false, reason: 'none' };
    const item = sub.items?.data?.[0];
    if (!item) return { ok: false, reason: 'none' };
    if (livePriceId(item.price) === priceId) return { ok: false, reason: 'same' };
    if (sub.status === 'past_due') return { ok: false, reason: 'past_due' };
    const target = await resolvePrice(stripe, priceId);
    const trialing = sub.status === 'trialing';
    return {
        ok: true,
        sub,
        item,
        target,
        trialing,
        // During a trial nothing is charged now; the new price starts when it ends.
        proration: trialing ? 'none' : 'always_invoice',
        from: describePrice(item.price),
    };
};

// The preview the site shows before switching: due today, then the new price.
const previewSwitch = async (stripe, user, priceId) => {
    const plan = await planSwitch(stripe, user, priceId);
    if (!plan.ok) return plan;
    const targetPrice = await stripe.prices.retrieve(plan.target);
    let dueToday = 0;
    if (!plan.trialing) {
        const invoice = await stripe.invoices.createPreview({
            customer: typeof plan.sub.customer === 'string' ? plan.sub.customer : plan.sub.customer.id,
            subscription: plan.sub.id,
            subscription_details: {
                items: [{ id: plan.item.id, price: plan.target }],
                proration_behavior: plan.proration,
            },
        });
        dueToday = Math.max(0, invoice.amount_due || 0);
    }
    return {
        ok: true,
        from: plan.from,
        to: describePrice(targetPrice),
        dueToday,
        trialing: plan.trialing,
        trialEnd: plan.trialing && plan.sub.trial_end ? new Date(plan.sub.trial_end * 1000) : null,
        cancelling: !!plan.sub.cancel_at_period_end,
    };
};

// Moves the live subscription to priceId. A failed charge leaves it as it was
// (error_if_incomplete). A plan set to cancel stops cancelling.
const switchPlan = async (stripe, user, priceId) => {
    const plan = await planSwitch(stripe, user, priceId);
    if (!plan.ok) return plan;
    const updated = await stripe.subscriptions.update(plan.sub.id, {
        items: [{ id: plan.item.id, price: plan.target }],
        proration_behavior: plan.proration,
        payment_behavior: 'error_if_incomplete',
        cancel_at_period_end: false,
        metadata: { ...(plan.sub.metadata || {}), switchedFrom: livePriceId(plan.item.price) || '', switchedAt: new Date().toISOString() },
    });
    return { ok: true, subscriptionId: updated.id, status: updated.status, from: plan.from, to: describePrice(updated.items?.data?.[0]?.price) };
};

const REASON_MESSAGES = {
    unknown: "That isn't a plan we sell.",
    none: "You don't have a subscription to change.",
    same: "You're already on that plan.",
    past_due: 'Your last payment failed. Update your card in Manage subscription on your profile first.',
};

module.exports = { liveSubscriptionFor, planSwitch, previewSwitch, switchPlan, SUBSCRIPTION_PRICES, REASON_MESSAGES };
