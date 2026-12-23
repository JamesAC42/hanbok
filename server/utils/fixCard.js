// A subscription whose charge failed (status past_due) loses Plus until a
// retry succeeds (controllers/handleWebhook.js). These helpers give that person
// a one-tap way back: a Stripe page to change the card, then an immediate retry
// of the open invoice with the new card.

const { tierForSubscription } = require('./subscriptionTier');

const FAILING = 'past_due';

// The user's subscription, or null when there is none to fix.
const failingSubscription = async (stripe, user) => {
    const id = user?.subscription?.stripeSubscriptionId;
    if (!id) return null;
    const sub = await stripe.subscriptions.retrieve(id, { expand: ['latest_invoice'] });
    return sub;
};

// Stripe's own page for changing the card on file. returnUrl is where Stripe
// sends them afterwards. Falls back to the plain billing page when the
// payment-method flow isn't allowed by the portal settings.
const fixCardUrl = async (stripe, user, returnUrl) => {
    const sub = await failingSubscription(stripe, user);
    if (!sub) return { ok: false, reason: 'none' };
    const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
    try {
        const session = await stripe.billingPortal.sessions.create({
            customer,
            return_url: returnUrl,
            flow_data: {
                type: 'payment_method_update',
                after_completion: { type: 'redirect', redirect: { return_url: returnUrl } },
            },
        });
        return { ok: true, url: session.url, status: sub.status };
    } catch (error) {
        console.warn('Fix card: payment method flow failed, using the plain billing page:', error.message);
        const session = await stripe.billingPortal.sessions.create({ customer, return_url: returnUrl });
        return { ok: true, url: session.url, status: sub.status };
    }
};

// After the card changes: make it the subscription's card (Checkout set the old
// one on the subscription itself, which wins over the customer's default), then
// pay the open invoice now instead of waiting for Stripe's next retry.
// Returns { ok, status: 'paid' | 'not_failing' | 'no_card' | 'declined' }.
const retryPayment = async (stripe, user) => {
    const sub = await failingSubscription(stripe, user);
    if (!sub) return { ok: false, status: 'none' };
    if (sub.status !== FAILING) return { ok: true, status: 'not_failing' };
    const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
    const customer = await stripe.customers.retrieve(customerId);
    const card = customer?.invoice_settings?.default_payment_method;
    const cardId = typeof card === 'string' ? card : card?.id;
    if (!cardId) return { ok: true, status: 'no_card' };
    const current = typeof sub.default_payment_method === 'string' ? sub.default_payment_method : sub.default_payment_method?.id;
    if (current !== cardId) {
        await stripe.subscriptions.update(sub.id, { default_payment_method: cardId });
    }
    const invoice = sub.latest_invoice;
    const invoiceId = typeof invoice === 'string' ? invoice : invoice?.id;
    const open = typeof invoice === 'object' ? invoice?.status === 'open' : true;
    if (!invoiceId || !open) return { ok: true, status: 'not_failing' };
    try {
        await stripe.invoices.pay(invoiceId, { payment_method: cardId });
        return { ok: true, status: 'paid' };
    } catch (error) {
        if (error?.type === 'StripeCardError' || error?.code === 'card_declined') return { ok: true, status: 'declined' };
        throw error;
    }
};

// After a paid retry: give the plan back now instead of waiting for the
// webhook (customer.subscription.updated -> active does the same thing, so
// whichever runs second changes nothing). Returns the tier set, or null.
const restorePlan = async (db, stripe, user) => {
    const id = user?.subscription?.stripeSubscriptionId;
    if (!id) return null;
    const sub = await stripe.subscriptions.retrieve(id);
    if (sub.status !== 'active') return null;
    const tier = tierForSubscription(sub);
    if (tier === undefined) return null;
    const newTier = user.lifetime?.purchasedAt ? Math.max(tier, 2) : tier;
    await db.collection('users').updateOne(
        { userId: user.userId, 'subscription.stripeSubscriptionId': id },
        { $set: { tier: newTier, 'subscription.status': 'active' } },
    );
    return newTier;
};

// A failed charge paid some other way (Stripe's emailed update-card page, or a
// Stripe retry after the customer added a card) leaves the declined card on the
// subscription, so the next renewal would fail again. When a past-due
// subscription turns active, make the card that paid it the subscription's card.
// Returns the payment method id set, or null when nothing changed.
const adoptPayingCard = async (stripe, subscription) => {
    const idOf = (x) => (typeof x === 'string' ? x : x?.id);
    const invoiceId = idOf(subscription?.latest_invoice);
    if (!invoiceId) return null;
    const invoice = await stripe.invoices.retrieve(invoiceId, { expand: ['payment_intent'] });
    if (invoice?.status !== 'paid') return null;
    const paidWith = idOf(invoice.payment_intent?.payment_method);
    if (!paidWith || paidWith === idOf(subscription.default_payment_method)) return null;
    await stripe.subscriptions.update(subscription.id, { default_payment_method: paidWith });
    return paidWith;
};

module.exports = { fixCardUrl, retryPayment, failingSubscription, restorePlan, adoptPayingCard };
