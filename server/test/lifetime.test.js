const test = require('node:test');
const assert = require('node:assert');
const {
    isLifetimePrice, hasLifetime, amountFromPrice, salePrice, getLifetimeOffer,
    resetLifetimeCache, lifetimeUpdate, subscriptionAfterLifetime,
    scheduledSale, saleCouponId, saleName, lifetimeInLimitPopup,
} = require('../utils/lifetime');
const { resetDealCache } = require('../utils/yearlyDeal');
const { trialEndsAt, isPaying } = require('../utils/autoTrial');

const NOW = Date.parse('2027-01-20T00:00:00Z');
const env = (extra = {}) => ({ LIFETIME_PRICE_ID: 'price_life', ...extra });
const price = { id: 'price_life', active: true, type: 'one_time', unit_amount: 19900, currency: 'usd' };
const fresh = () => { resetLifetimeCache(); resetDealCache(); };

test('off without LIFETIME_PRICE_ID, and no Stripe call', async () => {
    fresh();
    let called = false;
    const offer = await getLifetimeOffer({ retrievePrice: async () => { called = true; }, retrieveCoupon: async () => null }, {}, NOW);
    assert.strictEqual(offer, null);
    assert.strictEqual(called, false);
    assert.strictEqual(isLifetimePrice('price_life', {}), false);
});

test('reads the amount from the Stripe price', async () => {
    fresh();
    const offer = await getLifetimeOffer({ retrievePrice: async () => price, retrieveCoupon: async () => null }, env(), NOW);
    assert.deepStrictEqual(offer, { amount: 199, currency: 'usd', sale: null });
});

test('an archived or recurring price turns lifetime off', () => {
    assert.strictEqual(amountFromPrice({ ...price, active: false }), null);
    assert.strictEqual(amountFromPrice({ ...price, type: 'recurring' }), null);
    assert.strictEqual(amountFromPrice(null), null);
});

test('a live sale coupon gives the sale price and its end date', async () => {
    fresh();
    const redeemBy = Date.parse('2027-02-01T00:00:00Z') / 1000;
    const offer = await getLifetimeOffer({
        retrievePrice: async () => price,
        retrieveCoupon: async () => ({ id: 'lny', valid: true, percent_off: 25, duration: 'once', redeem_by: redeemBy }),
    }, env({ LIFETIME_SALE_COUPON_ID: 'lny', SALE_NAME: 'Lunar New Year sale' }), NOW);
    assert.deepStrictEqual(offer.sale, {
        couponId: 'lny', percentOff: 25, amountOff: null, endsAt: '2027-02-01T00:00:00.000Z', price: 149.25, name: 'Lunar New Year sale',
    });
});

test('an expired sale coupon shows the full price', async () => {
    fresh();
    const offer = await getLifetimeOffer({
        retrievePrice: async () => price,
        retrieveCoupon: async () => ({ id: 'old', valid: true, amount_off: 5000, duration: 'once', redeem_by: NOW / 1000 - 60 }),
    }, env({ LIFETIME_SALE_COUPON_ID: 'old' }), NOW);
    assert.strictEqual(offer.sale, null);
});

test('salePrice handles percent and amount coupons', () => {
    assert.strictEqual(salePrice(199, { percentOff: 30 }), 139.3);
    assert.strictEqual(salePrice(199, { amountOff: 50 }), 149);
    assert.strictEqual(salePrice(199, null), null);
});

test('the lifetime update sets Plus and records the purchase', () => {
    const now = new Date(NOW);
    const update = lifetimeUpdate({ id: 'cs_1', amount_total: 14900, currency: 'usd', customer: 'cus_1', metadata: { deal: 'lny' } }, now);
    assert.deepStrictEqual(update, {
        tier: 2,
        lifetime: { purchasedAt: now, sessionId: 'cs_1', amount: 14900, currency: 'usd', customerId: 'cus_1', coupon: 'lny' },
    });
    assert.strictEqual(hasLifetime({ lifetime: update.lifetime }), true);
    assert.strictEqual(hasLifetime({ tier: 2 }), false);
});

test('a running subscription is stopped after a lifetime purchase', () => {
    assert.strictEqual(subscriptionAfterLifetime({ status: 'trialing' }), 'cancel');
    assert.strictEqual(subscriptionAfterLifetime({ status: 'active' }), 'cancelAtPeriodEnd');
    assert.strictEqual(subscriptionAfterLifetime({ status: 'active', cancel_at_period_end: true }), null);
    assert.strictEqual(subscriptionAfterLifetime({ status: 'canceled' }), null);
    assert.strictEqual(subscriptionAfterLifetime(null), null);
});

test('a leftover no-card trial does not end lifetime Plus', () => {
    const user = { tier: 2, autoTrial: { endsAt: new Date(NOW + 86400000) }, lifetime: { purchasedAt: new Date(NOW) } };
    assert.strictEqual(trialEndsAt(user), null);
    assert.strictEqual(isPaying(user), true);
});

test('LIFETIME_SALES picks the sale that started most recently', () => {
    const e = { LIFETIME_SALES: '2026-12-26T05:00:00Z|ny|New Year sale, 2027-02-01T05:00:00Z|lny|Lunar New Year sale, junk', LIFETIME_SALE_COUPON_ID: 'fallback' };
    assert.strictEqual(scheduledSale(e, Date.parse('2026-12-20T00:00:00Z')), null);
    assert.strictEqual(saleCouponId(e, Date.parse('2026-12-20T00:00:00Z')), 'fallback');
    assert.strictEqual(saleCouponId(e, Date.parse('2026-12-27T00:00:00Z')), 'ny');
    assert.strictEqual(saleName(e, Date.parse('2026-12-27T00:00:00Z')), 'New Year sale');
    assert.strictEqual(saleCouponId(e, Date.parse('2027-02-02T00:00:00Z')), 'lny');
    assert.strictEqual(saleName(e, Date.parse('2027-02-02T00:00:00Z')), 'Lunar New Year sale');
});

test('a scheduled sale shows only from its start until its coupon ends', async () => {
    const e = env({ LIFETIME_SALES: '2026-12-26T05:00:00Z|ny|New Year sale' });
    const coupon = { id: 'ny', valid: true, amount_off: 5000, duration: 'once', redeem_by: Date.parse('2027-01-03T04:59:00Z') / 1000 };
    const deps = { retrievePrice: async () => price, retrieveCoupon: async () => coupon };
    fresh();
    assert.strictEqual((await getLifetimeOffer(deps, e, Date.parse('2026-12-25T00:00:00Z'))).sale, null);
    fresh();
    const during = await getLifetimeOffer(deps, e, Date.parse('2026-12-28T00:00:00Z'));
    assert.strictEqual(during.sale.price, 149);
    assert.strictEqual(during.sale.name, 'New Year sale');
    fresh();
    assert.strictEqual((await getLifetimeOffer(deps, e, Date.parse('2027-01-04T00:00:00Z'))).sale, null);
});

test('staging preview offer: parsed from LIFETIME_PREVIEW and gone after its end', () => {
    const { previewLifetimeOffer } = require('../utils/lifetime');
    const e = { LIFETIME_PREVIEW: '199|149|2027-01-03T05:59:00Z|New Year sale' };
    const before = Date.parse('2026-12-30T00:00:00Z');
    const offer = previewLifetimeOffer(e, before);
    assert.strictEqual(offer.amount, 199);
    assert.strictEqual(offer.sale.price, 149);
    assert.strictEqual(offer.sale.amountOff, 50);
    assert.strictEqual(offer.sale.endsAt, '2027-01-03T05:59:00.000Z');
    assert.strictEqual(offer.sale.name, 'New Year sale');
    assert.strictEqual(previewLifetimeOffer(e, Date.parse('2027-01-03T06:00:00Z')), null);
    assert.strictEqual(previewLifetimeOffer({}, before), null);
    assert.strictEqual(previewLifetimeOffer({ LIFETIME_PREVIEW: '149|199|2027-01-03T05:59:00Z' }, before), null);
});

test('the staging preview is never in the production flags', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const prod = fs.readFileSync(path.join(__dirname, '../config/flags.production.env'), 'utf8');
    assert.doesNotMatch(prod, /^LIFETIME_PREVIEW=/m);
});

test('Lifetime in the weekly limit popup: off without a date, on from it', () => {
    const at = (iso) => Date.parse(iso);
    assert.strictEqual(lifetimeInLimitPopup({}, at('2027-01-10T00:00:00Z')), false);
    assert.strictEqual(lifetimeInLimitPopup({ LIFETIME_IN_LIMIT_POPUP_FROM: 'soon' }, at('2027-01-10T00:00:00Z')), false);
    const e = { LIFETIME_IN_LIMIT_POPUP_FROM: '2027-01-13T05:00:00Z' };
    assert.strictEqual(lifetimeInLimitPopup(e, at('2027-01-13T04:59:00Z')), false);
    assert.strictEqual(lifetimeInLimitPopup(e, at('2027-01-13T05:00:00Z')), true);
});
