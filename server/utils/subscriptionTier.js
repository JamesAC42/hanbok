// Which plan tier a Stripe subscription pays for. Same table as the webhook
// (controllers/handleWebhook.js) and checkout (auth/handleCheckoutComplete.js);
// livePriceId maps the newer $9.99 / $69.99 prices back to these ids.
const { livePriceId } = require('./stripeTestPrices');

const TIER_BY_PRICE = {
    price_1R94kODv6kE7Gata9Zwzvvom: 1, // Basic monthly
    price_1Rjh9EDv6kE7GataEdXl4ICx: 1, // Basic yearly
    price_1QtBf2Dv6kE7Gatasq6pq1Tc: 2, // Plus monthly
    price_1RjhBODv6kE7GatajkAfu5cB: 2, // Plus yearly
};

const tierForSubscription = (subscription) => {
    const priceId = livePriceId(subscription?.items?.data?.[0]?.price);
    return priceId ? TIER_BY_PRICE[priceId] : undefined;
};

module.exports = { TIER_BY_PRICE, tierForSubscription };
