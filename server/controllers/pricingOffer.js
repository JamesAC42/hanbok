const { getDb } = require('../database');
const { isSchoolEmail, isStudentEligible, studentCouponId, studentDiscountPercent } = require('../utils/studentDiscount');
const { plusTrialDays, trialDaysFor, isTrialEligible } = require('../utils/plusTrial');
const { getYearlyDeal, isDealEligible } = require('../utils/yearlyDeal');
const { getTrialEndOffer, getTrialEndMonthlyOffer } = require('../utils/trialEndOffer');
const { carryOverTrialEnd } = require('../utils/autoTrial');
const { getLifetimeOffer, previewLifetimeOffer, hasLifetime, lifetimePriceId, lifetimeInLimitPopup } = require('../utils/lifetime');
const { resolvePrice } = require('../utils/stripeTestPrices');
const { stagingToolsOn } = require('./stagingTools');

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const retrieveCoupon = (id) => stripe.coupons.retrieve(id);
const retrievePrice = async (id) => stripe.prices.retrieve(await resolvePrice(stripe, id));

// What the pricing page should say about the student price for this visitor.
const getPricingOffer = async (req, res) => {
    const enabled = !!studentCouponId();
    const offer = {
        student: { enabled, percent: studentDiscountPercent(), eligible: false, schoolEmail: false },
        trial: { days: plusTrialDays(), eligible: isTrialEligible(null) },
        // On the no-card trial, or free Plus from an invite, with 2+ days left: a plan
        // bought now starts billing when it ends
        trialCarryOver: null,
        deal: null,
        // Cheap first month of Plus right after the no-card trial (TRIAL_END_MONTHLY_COUPON_ID)
        monthly: null,
        // Lifetime Plus while LIFETIME_PRICE_ID is set: { amount, currency, sale, owned, inLimitPopup }
        lifetime: null
    };
    // Staging only: a fake sale so the sale strip can be checked (utils/lifetime).
    const preview = stagingToolsOn() ? previewLifetimeOffer() : null;
    const lifetime = preview || await getLifetimeOffer({ retrievePrice, retrieveCoupon });
    if (lifetime) {
        const { sale, ...rest } = lifetime;
        offer.lifetime = { ...rest, priceId: lifetimePriceId(), sale: sale ? (({ couponId, ...shown }) => shown)(sale) : null, owned: false, inLimitPopup: lifetimeInLimitPopup() };
    }
    const deal = await getYearlyDeal(retrieveCoupon);
    if (deal) {
        const { couponId, ...shown } = deal;
        offer.deal = { ...shown, eligible: true };
    }

    const userId = req.session?.user?.userId;
    if (userId) {
        try {
            const user = await getDb().collection('users').findOne({ userId }, {
                projection: { email: 1, verified: 1, googleId: 1, tier: 1, hasUsedFreeTrial: 1, autoTrial: 1, giftPlus: 1, referredBy: 1, 'subscription.stripeSubscriptionId': 1, 'subscription.status': 1, 'lifetime.purchasedAt': 1 }
            });
            offer.trial = { days: trialDaysFor(user), eligible: isTrialEligible(user) };
            if (offer.lifetime) offer.lifetime.owned = hasLifetime(user);
            const carryOver = carryOverTrialEnd(user);
            if (carryOver) offer.trialCarryOver = { endsAt: carryOver.toISOString() };
            if (offer.deal) offer.deal.eligible = isDealEligible(user);
            // Right after a no-card trial ends, their personal offer replaces the yearly deal.
            const trialEnd = await getTrialEndOffer(user, retrieveCoupon);
            if (trialEnd) {
                const { couponId, ...shown } = trialEnd;
                offer.deal = { ...shown, eligible: true };
            }
            const monthly = isDealEligible(user) ? await getTrialEndMonthlyOffer(user, retrieveCoupon) : null;
            if (monthly) {
                const { couponId, ...shown } = monthly;
                offer.monthly = { ...shown, eligible: true };
            }
            if (enabled) {
                offer.student.schoolEmail = isSchoolEmail(user?.email);
                offer.student.eligible = isStudentEligible(user);
            }
        } catch (error) {
            console.error('Error checking pricing offer:', error);
        }
    }

    res.json({ success: true, ...offer });
};

module.exports = getPricingOffer;
