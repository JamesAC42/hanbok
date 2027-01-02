// Lifetime Plus: one payment, Plus for good. Off until LIFETIME_PRICE_ID names a
// one-time Stripe price. The amount shown on the site is read from that price,
// and a sale is read from LIFETIME_SALE_COUPON_ID (its "Redeem by" date is the
// countdown), so the site can't show a price Stripe won't charge.
// SALE_NAME ("Lunar New Year sale") labels the banner; optional.
// LIFETIME_SALES schedules sales ahead of time, so nobody has to merge on a
// holiday: "start|couponId|name" entries, comma-separated, e.g.
// "2026-12-26T05:00:00Z|abc|New Year sale,2027-02-01T05:00:00Z|def|Lunar New Year sale".
// The entry that started most recently runs until its coupon's "Redeem by".
const { getCouponDeal } = require('./yearlyDeal');

const CACHE_MS = 10 * 60 * 1000;
const priceCache = new Map(); // priceId -> { at, raw }

const lifetimePriceId = (env = process.env) => env.LIFETIME_PRICE_ID || null;
const parseSales = (raw) => String(raw || '').split(',').map((entry) => {
    const [start, couponId, name] = entry.split('|').map((part) => (part || '').trim());
    const startsAt = Date.parse(start);
    return couponId && Number.isFinite(startsAt) ? { startsAt, couponId, name: name || null } : null;
}).filter(Boolean);

// The scheduled sale that has started most recently, or null.
const scheduledSale = (env = process.env, now = Date.now()) => parseSales(env.LIFETIME_SALES)
    .filter((sale) => sale.startsAt <= now)
    .sort((a, b) => b.startsAt - a.startsAt)[0] || null;

const saleCouponId = (env = process.env, now = Date.now()) =>
    scheduledSale(env, now)?.couponId || env.LIFETIME_SALE_COUPON_ID || null;
const saleName = (env = process.env, now = Date.now()) => {
    const scheduled = scheduledSale(env, now);
    if (scheduled) return scheduled.name;
    return (env.SALE_NAME || '').trim() || null;
};

const isLifetimePrice = (priceId, env = process.env) => !!priceId && priceId === lifetimePriceId(env);

const hasLifetime = (user) => !!user?.lifetime?.purchasedAt;

// Lifetime beside Plus on the weekly limit popup: off while
// LIFETIME_IN_LIMIT_POPUP_FROM is empty, on from the date it names.
const lifetimeInLimitPopup = (env = process.env, now = Date.now()) => {
    const from = Date.parse((env.LIFETIME_IN_LIMIT_POPUP_FROM || '').trim());
    return Number.isFinite(from) && now >= from;
};

// { amount, currency } from a Stripe price, or null when it can't be sold.
const amountFromPrice = (price) => {
    if (!price || price.deleted || price.active === false) return null;
    if (price.type && price.type !== 'one_time') return null;
    if (typeof price.unit_amount !== 'number') return null;
    return { amount: price.unit_amount / 100, currency: price.currency || 'usd' };
};

const getPriceAmount = async (priceId, retrievePrice, now = Date.now()) => {
    const hit = priceCache.get(priceId);
    if (hit && now - hit.at < CACHE_MS) return amountFromPrice(hit.raw);
    let raw = null;
    try {
        raw = await retrievePrice(priceId);
    } catch (error) {
        console.error(`Error loading price ${priceId}:`, error.message);
    }
    priceCache.set(priceId, { at: now, raw });
    return amountFromPrice(raw);
};

const salePrice = (amount, sale) => {
    if (!sale) return null;
    if (sale.percentOff) return Math.round(amount * (100 - sale.percentOff)) / 100;
    if (sale.amountOff) return Math.max(0, Math.round((amount - sale.amountOff) * 100) / 100);
    return null;
};

// What the site may say about lifetime right now, or null when it's off.
// { amount, currency, sale: { couponId, percentOff, amountOff, endsAt, price, name } | null }
// Staging has no live Lifetime price or sale coupon, so the sale strip can't
// be seen there. LIFETIME_PREVIEW="amount|salePrice|endsAt|name" (staging
// flags only; the caller also checks STAGING_TOOLS + a test Stripe key) fakes
// the signed-out offer for /api/pricing/offer. Null once endsAt has passed.
const previewLifetimeOffer = (env = process.env, now = Date.now()) => {
    const [amount, price, ends, name] = String(env.LIFETIME_PREVIEW || '').split('|').map((part) => (part || '').trim());
    const full = Number(amount);
    const discounted = Number(price);
    const endsAt = Date.parse(ends);
    if (!(full > 0) || !(discounted > 0) || discounted >= full || !Number.isFinite(endsAt) || endsAt <= now) return null;
    return {
        amount: full,
        currency: 'usd',
        sale: { couponId: 'preview', percentOff: null, amountOff: Math.round((full - discounted) * 100) / 100, endsAt: new Date(endsAt).toISOString(), price: discounted, name: name || null },
    };
};

const getLifetimeOffer = async ({ retrievePrice, retrieveCoupon }, env = process.env, now = Date.now()) => {
    const priceId = lifetimePriceId(env);
    if (!priceId) return null;
    const price = await getPriceAmount(priceId, retrievePrice, now);
    if (!price) return null;
    const deal = await getCouponDeal(saleCouponId(env, now), retrieveCoupon, now);
    const discounted = deal ? salePrice(price.amount, deal) : null;
    const sale = deal && discounted !== null && discounted < price.amount
        ? { couponId: deal.couponId, percentOff: deal.percentOff, amountOff: deal.amountOff, endsAt: deal.endsAt, price: discounted, name: saleName(env, now) }
        : null;
    return { ...price, sale };
};

const resetLifetimeCache = () => { priceCache.clear(); };

// The user update for a finished lifetime checkout.
const lifetimeUpdate = (session, now = new Date()) => ({
    tier: 2,
    lifetime: {
        purchasedAt: now,
        sessionId: session.id,
        amount: session.amount_total ?? null,
        currency: session.currency || null,
        customerId: session.customer || null,
        coupon: session.metadata?.deal || null,
    },
});

// What to do with a subscription the buyer still has: a trial is cancelled now
// (nothing was charged), a paid one stops renewing at the end of the period
// they already paid for. null when there's nothing to do.
const subscriptionAfterLifetime = (subscription) => {
    if (!subscription || ['canceled', 'incomplete_expired'].includes(subscription.status)) return null;
    if (subscription.status === 'trialing') return 'cancel';
    if (subscription.cancel_at_period_end) return null;
    return 'cancelAtPeriodEnd';
};

module.exports = {
    lifetimePriceId, parseSales, scheduledSale, saleCouponId, saleName, isLifetimePrice, hasLifetime,
    lifetimeInLimitPopup, amountFromPrice, salePrice, getLifetimeOffer, previewLifetimeOffer, resetLifetimeCache,
    lifetimeUpdate, subscriptionAfterLifetime,
};
