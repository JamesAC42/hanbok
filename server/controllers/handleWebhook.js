const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { getDb } = require('../database');
const handleCheckoutComplete = require('./auth/handleCheckoutComplete');
const { sendCardTrialReminder } = require('../services/cardTrialReminder');
const { sendCheckoutRecovery } = require('../services/checkoutRecovery');

// Events we care about and want to log
const { failedInvoiceSubscription } = require('../utils/stripeInvoice');
const { livePriceId } = require('../utils/stripeTestPrices');
const { adoptPayingCard } = require('../utils/fixCard');
const { tierWithoutPlan } = require('../utils/giftPlus');

const IMPORTANT_EVENTS = [
    'checkout.session.completed',
    'customer.subscription.updated',
    'customer.subscription.deleted',
    'payment_intent.payment_failed',
    'customer.subscription.trial_will_end',
    'checkout.session.expired',
    'invoice.payment_failed'
];

const handleWebhook = async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
        event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
        console.error('Webhook Error:', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
        // Only log important events
        if (IMPORTANT_EVENTS.includes(event.type)) {
            console.log('Processing event:', event.type);
        }

        const db = getDb();
        
        // Helper function to downgrade user
        const downgradeUser = async (subscriptionId, status = 'cancelled') => {
            const user = await db.collection('users').findOne({ 
                'subscription.stripeSubscriptionId': subscriptionId 
            });
            
            if (user?.lifetime?.purchasedAt) {
                // Lifetime Plus outlives the subscription it replaced.
                console.log(`Subscription ${subscriptionId} ended for lifetime user ${user.userId}; keeping Plus`);
                await db.collection('users').updateOne(
                    { userId: user.userId },
                    { $set: { 'subscription.status': 'cancelled', 'subscription.endDate': new Date() } }
                );
                return user;
            }

            if (user) {
                console.log(`Downgrading user ${user.userId} for subscription ${subscriptionId}`);
                await db.collection('users').updateOne(
                    { 'subscription.stripeSubscriptionId': subscriptionId },
                    { 
                        $set: { 
                            // Free Plus days from an invite outlive a plan that was cancelled during them.
                            tier: status === 'cancelled' ? tierWithoutPlan(user) : 0,
                            maxSavedSentences: 30,
                            maxSavedWords: 60,
                            remainingAudioGenerations: 10,
                            'subscription.status': status,
                            'subscription.endDate': new Date()
                        }
                    }
                );
                return user;
            }
            return null;
        };

        // Helper function to handle subscription updates (upgrades/downgrades)
        const handleSubscriptionUpdate = async (subscription) => {
            try {
                // Get the current price/plan from the subscription
                const priceId = livePriceId(subscription.items?.data?.[0]?.price);
                if (!priceId) {
                    console.log('No price ID found in subscription update');
                    return;
                }

                console.log('Subscription update - Price ID:', priceId);

                // Map price IDs to tiers
                const TIER_MAPPING = {
                    'price_1R94kODv6kE7Gata9Zwzvvom': 1, // BASIC_SUBSCRIPTION
                    'price_1Rjh9EDv6kE7GataEdXl4ICx': 1, // BASIC_SUBSCRIPTION_YEARLY
                    'price_1QtBf2Dv6kE7Gatasq6pq1Tc': 2, // PLUS_SUBSCRIPTION
                    'price_1RjhBODv6kE7GatajkAfu5cB': 2, // PLUS_SUBSCRIPTION_YEARLY
                };

                const mappedTier = TIER_MAPPING[priceId];
                if (mappedTier === undefined) {
                    console.log('Unknown price ID for subscription update:', priceId);
                    return;
                }

                // Find user by subscription ID
                const user = await db.collection('users').findOne({ 
                    'subscription.stripeSubscriptionId': subscription.id 
                });

                if (!user) {
                    console.log('No user found for subscription ID:', subscription.id);
                    return;
                }

                // Lifetime Plus never drops below Plus.
                const newTier = user.lifetime?.purchasedAt ? Math.max(mappedTier, 2) : mappedTier;

                console.log(`Updating user ${user.userId} to tier ${newTier}`);

                // Prepare subscription update
                const subscriptionUpdate = {
                    tier: newTier,
                    'subscription.status': subscription.status,
                    'subscription.startDate': new Date(subscription.current_period_start * 1000),
                    'subscription.stripeSubscriptionId': subscription.id,
                    'subscription.customerId': subscription.customer
                };

                // Check if this subscription has a trial and mark it as used
                if (subscription.trial_end && subscription.trial_end > Date.now() / 1000) {
                    subscriptionUpdate.hasUsedFreeTrial = true;
                    console.log('Marking user as having used free trial (subscription update)');
                }

                // Update user
                await db.collection('users').updateOne(
                    { userId: user.userId },
                    { $set: subscriptionUpdate }
                );

                console.log(`Successfully updated user ${user.userId} tier to ${newTier}`);

            } catch (error) {
                console.error('Error handling subscription update:', error);
            }
        };

        // Handle the event
        switch (event.type) {
            case 'checkout.session.completed':
                const session = event.data.object;
                console.log('\n=== Checkout Session Completed ===');
                console.log('Session ID:', session.id);
                console.log('User ID:', session.client_reference_id);
                console.log('Price ID:', session.metadata.priceId);
                console.log('Amount:', session.amount_total);
                if (session.subscription) {
                    console.log('Subscription ID:', session.subscription);
                    console.log('Customer ID:', session.customer);
                }
                console.log('================================\n');
                await handleCheckoutComplete(session);
                break;
                
            case 'customer.subscription.updated':
            case 'customer.subscription.deleted':
                const subscription = event.data.object;
                const isDeleted = event.type === 'customer.subscription.deleted';
                
                console.log(`\n=== Subscription ${isDeleted ? 'Deleted' : 'Updated'} ===`);
                console.log('Subscription ID:', subscription.id);
                console.log('Status:', subscription.status);
                if (subscription.cancellation_details?.reason) {
                    console.log('Cancel reason:', subscription.cancellation_details.reason);
                }
                if (subscription.trial_end) {
                    console.log('Was in trial:', subscription.status === 'trialing' ? 'Yes' : 'No');
                }
                console.log('============================\n');
                
                // Handle subscription updates (upgrades/downgrades/status changes)
                if (!isDeleted && subscription.status === 'active') {
                    await handleSubscriptionUpdate(subscription);
                    // Back from a failed charge: keep the card that paid it for renewals.
                    if (event.data.previous_attributes?.status === 'past_due') {
                        try {
                            const card = await adoptPayingCard(stripe, subscription);
                            if (card) console.log(`Subscription ${subscription.id}: renewals now use the card that paid the failed invoice`);
                        } catch (err) {
                            console.error('Could not move the subscription to the paying card:', err.message);
                        }
                    }
                }
                
                // Downgrade if subscription is in a failed/cancelled state
                if (['canceled', 'unpaid', 'incomplete_expired'].includes(subscription.status) || isDeleted) {
                    await downgradeUser(subscription.id);
                }
                break;

            case 'checkout.session.expired':
                try {
                    const result = await sendCheckoutRecovery({ db, session: event.data.object });
                    console.log('Checkout recovery email:', result);
                } catch (err) {
                    console.error('Checkout recovery email failed:', err.message);
                }
                break;

            case 'customer.subscription.trial_will_end':
                const trialSub = event.data.object;
                console.log('\n=== Trial Will End (3 days notice) ===');
                console.log('Subscription ID:', trialSub.id);
                console.log('Trial end date:', new Date(trialSub.trial_end * 1000));
                console.log('====================================\n');
                try {
                    const result = await sendCardTrialReminder({ db, subscription: trialSub });
                    console.log('Card trial reminder:', result);
                } catch (err) {
                    console.error('Card trial reminder failed:', err.message);
                }
                break;

            case 'invoice.payment_failed': {
                // A renewal or a card trial's first charge failed. Plus is for paid
                // periods only, so access stops now (status past_due) while Stripe
                // retries. If a retry succeeds, customer.subscription.updated comes
                // in as active and handleSubscriptionUpdate restores the plan. If
                // every retry fails, Stripe cancels the subscription (or marks it
                // unpaid) per Billing > Revenue recovery settings, and the
                // subscription.deleted / unpaid branch above keeps them on Free.
                const invoice = event.data.object;
                const subId = failedInvoiceSubscription(invoice);
                console.log('\n=== Invoice Payment Failed ===');
                console.log('Invoice ID:', invoice.id);
                console.log('Subscription ID:', subId);
                console.log('Amount:', invoice.amount_due);
                console.log('Attempt:', invoice.attempt_count);
                console.log('Next retry:', invoice.next_payment_attempt ? new Date(invoice.next_payment_attempt * 1000) : 'none (final)');
                console.log('===============================\n');
                if (subId) {
                    const user = await downgradeUser(subId, 'past_due');
                    console.log(user ? `Plus paused for user ${user.userId} until payment succeeds` : `No user for subscription ${subId}`);
                }
                break;
            }

            case 'payment_intent.payment_failed':
                const paymentIntent = event.data.object;
                console.error('Payment failed:', paymentIntent.id);
                break;

            default:
                // Don't log unhandled events that aren't important
                if (IMPORTANT_EVENTS.includes(event.type)) {
                    console.log(`Unhandled important event type ${event.type}`);
                }
        }
    } catch (error) {
        console.error('Error processing webhook:', error);
        return res.status(500).json({ error: 'Webhook handler failed' });
    }

    res.json({received: true});
};

module.exports = handleWebhook;
