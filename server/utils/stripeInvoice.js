// Subscription of a failed invoice: top-level on older Stripe API versions,
// under parent.subscription_details on 2025-03-31 and later.
const failedInvoiceSubscription = (invoice) => {
    const sub = invoice?.subscription || invoice?.parent?.subscription_details?.subscription || null;
    return typeof sub === 'string' ? sub : sub?.id || null;
};

module.exports = { failedInvoiceSubscription };
