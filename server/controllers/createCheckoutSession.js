const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { getDb } = require('../database');
const { isStudentEligible, studentCouponId } = require('../utils/studentDiscount');
const { trialDaysFor, isTrialEligible, isPlusPrice } = require('../utils/plusTrial');
const { getYearlyDeal, isDealEligible, isYearlyPrice } = require('../utils/yearlyDeal');
const { getTrialEndOffer, getTrialEndMonthlyOffer } = require('../utils/trialEndOffer');
const { isLifetimePrice, hasLifetime, getLifetimeOffer } = require('../utils/lifetime');
const { paidTrialCents, paidTrialLineItem, paidTrialCheckoutMessage } = require('../utils/paidTrial');
const { resolvePrice } = require('../utils/stripeTestPrices');
const { liveSubscriptionFor } = require('../utils/planSwitch');

// Staging sets FRONTEND_URL to its own address, so its checkouts come back there.
const SITE = process.env.FRONTEND_URL || 'https://hanbokstudy.com';
const PLUS_MONTHLY_PRICE_ID = 'price_1QtBf2Dv6kE7Gatasq6pq1Tc';
const { carryOverTrialEnd } = require('../utils/autoTrial');
const { REMINDER_DAYS } = require('../services/cardTrialReminder');
const { RECOVERY_AFTER_MINUTES } = require('../services/checkoutRecovery');

// Shown above the Checkout button on trial sessions
const trialCheckoutMessage = (days) => (days > REMINDER_DAYS
    ? `You won't be charged today. We'll email you ${REMINDER_DAYS} days before your ${days}-day trial ends, and you can cancel anytime from your Hanbok profile.`
    : `You won't be charged today. You can cancel anytime from your Hanbok profile before your ${days}-day trial ends.`);

// Which button started the checkout (e.g. layerGate, trialCard) and where it
// sat (e.g. map, sidebar). Saved on the session and the subscription so a paid
// subscriber can be traced back to the button (admin payers: `button`).
const tag = (value) => (typeof value === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(value) ? value : null);
const checkoutTags = (body = {}) => {
    const tags = {};
    const source = tag(body.source);
    const placement = tag(body.placement);
    if (source) tags.checkoutSource = source;
    if (placement) tags.checkoutPlacement = placement;
    return tags;
};

const createCheckoutSession = async (req, res) => {
    const { priceId } = req.body;
    const tags = checkoutTags(req.body);
    const userId = req.session.user.userId;

    console.log('Creating checkout session for user:', userId);

    try {
        // Get the price details to check if it's recurring
        // Staging (Stripe test mode) swaps in a test price; live returns priceId as is.
        const stripePriceId = await resolvePrice(stripe, priceId);
        const price = await stripe.prices.retrieve(stripePriceId);
        const isSubscription = price.type === 'recurring';

        const db = getDb();
        const user = await db.collection('users').findOne({ userId });

        // Lifetime Plus is a one-time payment, with the sale coupon applied while it runs.
        const lifetime = isLifetimePrice(priceId);
        if (lifetime && hasLifetime(user)) {
            return res.status(400).json({ error: 'You already have lifetime Plus' });
        }

        // Someone who already pays changes their plan instead (utils/planSwitch):
        // a second checkout would start a second subscription and leave the
        // first one billing.
        if (isSubscription) {
            const existing = await liveSubscriptionFor(stripe, user);
            if (existing) {
                return res.status(409).json({
                    error: 'You already have a subscription. Switch your plan instead.',
                    code: 'has_subscription',
                    status: existing.status,
                });
            }
        }

        // New subscribers get a free trial of Plus (monthly or yearly), longer when a friend invited them
        const withTrial = isSubscription && isPlusPrice(priceId) && isTrialEligible(user);
        const trialDays = trialDaysFor(user);

        // Base session configuration
        const sessionConfig = {
            mode: isSubscription ? 'subscription' : 'payment',
            payment_method_types: ['card'],
            line_items: [{
                price: stripePriceId,
                quantity: 1,
            }],
            metadata: {
                priceId: priceId,
                ...tags,
            },
            allow_promotion_codes: true,
            success_url: `${SITE}/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${SITE}/pricing`,
            client_reference_id: userId.toString(),
        };

        if (lifetime) {
            sessionConfig.metadata.lifetime = 'true';
            // Also on the charge, so the admin payments list can label it
            sessionConfig.payment_intent_data = { metadata: { lifetime: 'true' } };
            sessionConfig.customer_creation = 'always';
            const offer = await getLifetimeOffer({
                retrievePrice: async (id) => stripe.prices.retrieve(await resolvePrice(stripe, id)),
                retrieveCoupon: (id) => stripe.coupons.retrieve(id),
            });
            if (offer?.sale) {
                sessionConfig.discounts = [{ coupon: offer.sale.couponId }];
                delete sessionConfig.allow_promotion_codes;
                sessionConfig.metadata.deal = offer.sale.couponId;
            }
            if (user?.subscription?.stripeSubscriptionId && ['active', 'trialing'].includes(user.subscription.status)) {
                sessionConfig.custom_text = { submit: { message: 'This replaces your subscription. A trial ends now; a paid plan stops renewing and you keep Plus for good.' } };
            }
        }

        // On the no-card trial or a free month from an invite: keep the free days they have left.
        const carryOver = isSubscription && !withTrial ? carryOverTrialEnd(user) : null;
        if (carryOver) {
            sessionConfig.subscription_data = {
                trial_end: Math.floor(carryOver.getTime() / 1000),
                trial_settings: {
                    end_behavior: {
                        missing_payment_method: 'cancel',
                    },
                },
            };
            sessionConfig.metadata.trial = 'true';
            sessionConfig.metadata.autoTrialCarryOver = 'true';
        }

        if (withTrial) {
            sessionConfig.subscription_data = {
                trial_period_days: trialDays,
                trial_settings: {
                    end_behavior: {
                        missing_payment_method: 'cancel',
                    },
                },
            };
            sessionConfig.metadata.trial = 'true';
            if (user?.referredBy) sessionConfig.metadata.invited = 'true';
            sessionConfig.custom_text = { submit: { message: trialCheckoutMessage(trialDays) } };
            // The $1 version of the trial ask (CardTrialOffer price test): a
            // one-time line item, charged today on the trial's first invoice.
            const cents = req.body.paidTrial === true ? paidTrialCents() : 0;
            if (cents > 0) {
                sessionConfig.line_items.push(paidTrialLineItem(cents, trialDays));
                sessionConfig.metadata.paidTrial = String(cents);
                sessionConfig.custom_text = { submit: { message: paidTrialCheckoutMessage(cents, trialDays) } };
            }
            // Expire unfinished trial checkouts early so the recovery email
            // (services/checkoutRecovery) goes out while they still remember us
            sessionConfig.expires_at = Math.floor(Date.now() / 1000) + RECOVERY_AFTER_MINUTES * 60;
        }

        // Students get their coupon applied automatically. Stripe allows either a
        // discount or the promo-code box, not both.
        if (isSubscription) {
            if (isStudentEligible(user)) {
                sessionConfig.discounts = [{ coupon: studentCouponId() }];
                delete sessionConfig.allow_promotion_codes;
                sessionConfig.metadata.student = 'true';
            } else if (isYearlyPrice(priceId) && isDealEligible(user)) {
                // Their trial-end offer if it's still running, otherwise the yearly
                // deal while YEARLY_DEAL_COUPON_ID names a live coupon.
                const retrieve = (id) => stripe.coupons.retrieve(id);
                const deal = (await getTrialEndOffer(user, retrieve)) || (await getYearlyDeal(retrieve));
                if (deal) {
                    sessionConfig.discounts = [{ coupon: deal.couponId }];
                    delete sessionConfig.allow_promotion_codes;
                    sessionConfig.metadata.deal = deal.couponId;
                    if (deal.kind === 'trialEnd') sessionConfig.metadata.trialEndOffer = 'true';
                }
            } else if (priceId === PLUS_MONTHLY_PRICE_ID && isDealEligible(user)) {
                // Right after the no-card trial: a cheap first month (TRIAL_END_MONTHLY_COUPON_ID).
                const monthly = await getTrialEndMonthlyOffer(user, (id) => stripe.coupons.retrieve(id));
                if (monthly) {
                    sessionConfig.discounts = [{ coupon: monthly.couponId }];
                    delete sessionConfig.allow_promotion_codes;
                    sessionConfig.metadata.deal = monthly.couponId;
                    sessionConfig.metadata.trialEndOffer = 'monthly';
                }
            }
        }

        if (isSubscription && Object.keys(tags).length) {
            sessionConfig.subscription_data = {
                ...(sessionConfig.subscription_data || {}),
                metadata: { ...(sessionConfig.subscription_data?.metadata || {}), ...tags },
            };
        }

        const session = await stripe.checkout.sessions.create(sessionConfig);

        console.log('Created session with ID:', session.id);
        console.log('With metadata:', session.metadata);
        res.json({ url: session.url });
    } catch (error) {
        console.error('Error creating checkout session:', error);
        res.status(500).json({ error: 'Failed to create checkout session' });
    }
};

module.exports = createCheckoutSession;
module.exports.trialCheckoutMessage = trialCheckoutMessage;
module.exports.checkoutTags = checkoutTags;
