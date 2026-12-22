import { FREE_WEEKLY } from './freePlan.js';
// List prices in USD, shared by the pricing page and the plans popup.
// Since the Dec 2026 growth plan new buyers get Plus only, at $9.99 a month or
// $69.99 a year (server flag NEW_PLUS_PRICES: change both together). Basic
// stays here for the people who already have it; it isn't sold any more.
export const PLAN_PRICES = {
    basic: {
        monthly: 4,
        yearly: 40,
    },
    plus: {
        monthly: 9.99,
        yearly: 69.99, // $5.83/month billed yearly, 42% off monthly
    }
};

// false: the pricing page, popups and copy offer Plus only.
export const BASIC_FOR_SALE = false;

// "$5.83": a yearly price spread over 12 months.
export const perMonthPrice = (yearly) => Math.round((yearly / 12) * 100) / 100;

// English feature lines the pricing page shows, in the same order as each
// plan's list. Grammar and Speak are the fallbacks in pricing/page.jsx
// (those keys are not in the translation files). Offer descriptions join these.
export const PLAN_FEATURES = {
    free: [
        `${FREE_WEEKLY} sentence breakdowns a week`,
        'Limited AI conversations',
        'Limited dictionary access',
        'Save 20 grammar points, 5 practice questions a day',
        '5 minutes a week of speaking practice with Horang and Sora',
        'Community support',
    ],
    basic: [
        'Unlimited sentence analyses',
        'Unlimited extended text',
        '50 conversations per month',
        'Unlimited saves',
        'Unlimited grammar practice and Horangi lessons',
        '60 minutes a month of speaking practice',
        'Priority support',
    ],
    plus: [
        'Unlimited sentence breakdowns',
        'Unlimited grammar practice and Horangi lessons',
        '120 minutes a month of speaking practice',
        'Hear any sentence read aloud',
        'Break down text from photos and screenshots',
        'Priority support',
    ],
};

// Yearly price after the deal from /api/pricing/offer, or null without one.
export const dealYearlyPrice = (plan, deal) => {
    const list = PLAN_PRICES[plan]?.yearly;
    if (!deal || !list) return null;
    if (deal.percentOff) return Math.round(list * (100 - deal.percentOff)) / 100;
    if (deal.amountOff) return Math.max(0, Math.round((list - deal.amountOff) * 100) / 100);
    return null;
};

// First month of monthly Plus with the trial-end monthly offer (offer.monthly
// from /api/pricing/offer), or null without one.
export const monthlyOfferPrice = (offer) => {
    const list = PLAN_PRICES.plus.monthly;
    if (!offer) return null;
    if (offer.percentOff) return Math.round(list * (100 - offer.percentOff)) / 100;
    if (offer.amountOff) return Math.max(0, Math.round((list - offer.amountOff) * 100) / 100);
    return null;
};

// "$69.30" or "$70": drop cents when there are none.
export const formatPrice = (amount) =>
    `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

// Short headline for the deal: "30% off" or "$20 off".
export const dealAmountLabel = (deal) =>
    deal?.percentOff ? `${deal.percentOff}% off` : deal?.amountOff ? `${formatPrice(deal.amountOff)} off` : '';

// How long the discount lasts once you subscribe.
export const dealDurationLabel = (deal) => {
    if (!deal) return '';
    if (deal.duration === 'forever') return 'every year you stay';
    if (deal.duration === 'repeating' && deal.durationInMonths > 12) return `for ${deal.durationInMonths} months`;
    return 'your first year';
};

// "Ends Tuesday, October 20", in the visitor's time zone.
export const dealEndsLabel = (deal) => {
    if (!deal?.endsAt) return '';
    const date = new Date(deal.endsAt);
    if (Number.isNaN(date.getTime())) return '';
    return `Ends ${date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}`;
};

// Lifetime Plus from /api/pricing/offer (offer.lifetime): what it costs right now.
export const lifetimeNowPrice = (lifetime) => lifetime?.sale?.price ?? lifetime?.amount ?? null;

// "2d 04:13:22" until endsAt, or '' once it has passed.
export const countdownLabel = (endsAt, now = Date.now()) => {
    const ms = new Date(endsAt).getTime() - now;
    if (!Number.isFinite(ms) || ms <= 0) return '';
    const s = Math.floor(ms / 1000);
    const days = Math.floor(s / 86400);
    const pad = (n) => String(n).padStart(2, '0');
    const clock = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
    return days > 0 ? `${days}d ${clock}` : clock;
};
