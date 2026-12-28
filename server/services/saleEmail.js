// One email per Lifetime Plus sale (LIFETIME_SALES in the flags), from James,
// to every account that doesn't own Lifetime yet: the sale price, what Plus
// gets you, and when the sale ends. Subscribers get a version that says their
// subscription stops renewing if they switch.
//
// OFF unless SALE_EMAIL_ENABLED=true, EMAIL_ENABLED=true and an unsubscribe
// secret is set, and it only sends while a sale is running (the price and end
// date are read from Stripe, like the banner). Each account gets it at most
// once per sale (claimed on lifecycleEmails.sale_<couponId>). Sends a batch
// each hour (SALE_EMAIL_BATCH, default 40), paying accounts first, then the
// newest accounts, so it stays under the mailbox's sending limit. Turn the
// flag off to stop it partway. Uses the lifecycle emails' template,
// unsubscribe link and marketing opt-out.

const { getUnsubscribeSecret, renderEmail } = require('./lifecycleEmails');
const { getLifetimeOffer, hasLifetime } = require('../utils/lifetime');

const DEFAULT_BATCH = 40;
const MAX_BATCH = 200;
const SEND_DELAY_MS = 3000;
const RUN_INTERVAL_MS = 60 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 5 * 60 * 1000;
const FROM_NAME = 'James from Hanbok';

const isEnabled = (env = process.env) =>
    env.SALE_EMAIL_ENABLED === 'true' &&
    env.EMAIL_ENABLED === 'true' &&
    !!getUnsubscribeSecret(env);

const batchSize = (env = process.env) => {
    const n = parseInt(env.SALE_EMAIL_BATCH, 10);
    if (Number.isNaN(n) || n <= 0) return DEFAULT_BATCH;
    return Math.min(n, MAX_BATCH);
};

// lifecycleEmails key for one sale, so the next sale can email again.
const keyFor = (couponId) => `sale_${String(couponId).replace(/[^A-Za-z0-9_-]/g, '')}`;

// "January 2": the sale's last day, in US Eastern time (most payers are in the
// US). Redeem-by is the first moment after the sale, and it is often set a
// little after midnight (the New Year coupon stops at 05:59Z, 12:59 AM Eastern
// on January 3), so step back 6 hours before reading the date: otherwise the
// email names a day when the sale is already over.
const LAST_DAY_STEP_BACK_MS = 6 * 60 * 60 * 1000;
const endLabel = (endsAt) => {
    if (!endsAt) return null;
    const date = new Date(endsAt);
    if (Number.isNaN(date.getTime())) return null;
    return new Date(date.getTime() - LAST_DAY_STEP_BACK_MS).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'America/New_York' });
};

const money = (amount) => `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

// What the email says about the running sale, or null when none is running.
const saleData = (offer) => {
    if (!offer?.sale) return null;
    return {
        couponId: offer.sale.couponId,
        name: offer.sale.name || 'sale',
        price: money(offer.sale.price),
        was: money(offer.amount),
        ends: endLabel(offer.sale.endsAt),
    };
};

// ---------- rules (pure) ----------

const isSubscriber = (user) => (user.tier || 0) > 0
    && ['active', 'trialing', 'past_due'].includes(user.subscription?.status);

const skipReason = (user, key) => {
    if (!user || !user.email || typeof user.email !== 'string') return 'no-email';
    if (!user.googleId && user.verified === false) return 'unverified';
    if (user.emailPrefs && user.emailPrefs.marketing === false) return 'unsubscribed';
    if (hasLifetime(user)) return 'has-lifetime';
    if (user.lifecycleEmails && user.lifecycleEmails[key]) return 'already-sent';
    return null;
};

const emailFor = (user, sale) => (isSubscriber(user)
    ? { type: 'lifetimeSalePaid', data: { ...sale, plan: user.tier >= 2 ? 'Plus' : 'Basic' } }
    : { type: 'lifetimeSaleFree', data: sale });

// ---------- DB layer ----------

const getDb = () => require('../database').getDb();

const USER_PROJECTION = {
    userId: 1, name: 1, email: 1, verified: 1, googleId: 1, tier: 1, emailPrefs: 1,
    dateCreated: 1, lifecycleEmails: 1, lifetime: 1, 'subscription.status': 1,
};

// Mirrors skipReason in the query itself. The verified rule used to be checked
// only after the query, so unverified email accounts (never sent, never marked)
// piled up at the top of the newest-first list and filled each fetched page:
// runs sent 5-8 instead of 40 (Dec 26-27).
const candidateFilter = (key) => ({
    email: { $type: 'string' },
    'emailPrefs.marketing': { $ne: false },
    'lifetime.purchasedAt': { $exists: false },
    [`lifecycleEmails.${key}`]: { $exists: false },
    $or: [{ googleId: { $exists: true, $nin: [null, ''] } }, { verified: { $ne: false } }],
});

const findCandidates = async (db, key, limit = MAX_BATCH) => {
    const users = db.collection('users');
    const pick = async (extra, n) => (await users
        .find({ ...candidateFilter(key), ...extra })
        .project(USER_PROJECTION)
        .sort({ dateCreated: -1 })
        .limit(n * 2)
        .toArray()).filter((u) => !skipReason(u, key));
    const paid = (await pick({ tier: { $gt: 0 } }, limit)).slice(0, limit);
    if (paid.length >= limit) return paid;
    const free = await pick({ tier: { $not: { $gt: 0 } } }, limit - paid.length);
    return [...paid, ...free].slice(0, limit);
};

const claimSend = async (db, userId, key, now) => {
    const result = await db.collection('users').updateOne(
        { userId, ...candidateFilter(key) },
        { $set: { [`lifecycleEmails.${key}`]: now } }
    );
    return result.modifiedCount === 1;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const makeSender = async () => {
    const { createTransporter } = require('../utils/emailService');
    const transporter = createTransporter();
    await transporter.verify();
    return (mail) => transporter.sendMail({ from: `"${FROM_NAME}" <${process.env.EMAIL_USER}>`, ...mail });
};

const loadOffer = () => {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    return getLifetimeOffer({
        retrievePrice: (id) => stripe.prices.retrieve(id),
        retrieveCoupon: (id) => stripe.coupons.retrieve(id),
    });
};

const runSaleEmails = async ({
    db = getDb(),
    now = new Date(),
    cap = batchSize(),
    delayMs = SEND_DELAY_MS,
    secret = getUnsubscribeSecret(),
    offer,
    send,
} = {}) => {
    const summary = { paid: 0, free: 0, failed: 0, skipped: 0, sale: null };
    const sale = saleData(offer === undefined ? await loadOffer() : offer);
    if (!sale) return summary;
    summary.sale = sale.couponId;
    const key = keyFor(sale.couponId);
    const due = await findCandidates(db, key, cap);
    if (due.length === 0) return summary;

    const sendMail = send || await makeSender();

    for (const user of due) {
        if (!(await claimSend(db, user.userId, key, now))) { summary.skipped++; continue; }
        try {
            const { type, data } = emailFor(user, sale);
            const mail = renderEmail(type, { name: user.name, userId: user.userId, secret, data });
            await sendMail({ to: user.email, ...mail });
            summary[type === 'lifetimeSalePaid' ? 'paid' : 'free']++;
        } catch (error) {
            summary.failed++;
            console.error(`Sale email to user ${user.userId} failed:`, error.message);
            await db.collection('users').updateOne(
                { userId: user.userId },
                { $unset: { [`lifecycleEmails.${key}`]: '' } }
            ).catch(() => {});
        }
        if (delayMs > 0) await sleep(delayMs);
    }
    return summary;
};

// A sale to show in tests and previews when none is running.
const SAMPLE_SALE = { couponId: 'sample', name: 'New Year sale', price: '$149', was: '$199', ends: 'January 2' };

// Admin: send both versions to one address (the admin's own). Uses the running
// sale, or sample numbers before it starts. Marks nothing as sent.
const sendSaleTest = async ({ to, userId = 0, secret = getUnsubscribeSecret(), offer, send } = {}) => {
    if (process.env.EMAIL_ENABLED !== 'true') throw new Error('EMAIL_ENABLED is not true');
    if (!secret) throw new Error('No unsubscribe secret configured');
    const loaded = offer === undefined ? await loadOffer().catch(() => null) : offer;
    const sale = saleData(loaded) || SAMPLE_SALE;
    const sendMail = send || await makeSender();
    const { SAMPLE_LAST_DAY, closesLabel } = require('./saleLastDayEmail');
    const closes = sale === SAMPLE_SALE ? SAMPLE_LAST_DAY.closes : closesLabel(loaded.sale.endsAt);
    const versions = [
        ['lifetimeSaleFree', sale],
        ['lifetimeSalePaid', { ...sale, plan: 'Plus' }],
        ['lifetimeSaleLastDay', { ...sale, closes }],
    ];
    for (const [type, data] of versions) {
        const mail = renderEmail(type, { name: 'James', userId, secret, data });
        await sendMail({ to, ...mail, subject: `[test] ${mail.subject}` });
    }
    return { sent: versions.length, sample: sale === SAMPLE_SALE };
};

const saleEmailStatus = async ({ db = getDb(), offer } = {}) => {
    const sale = saleData(offer === undefined ? await loadOffer().catch(() => null) : offer);
    if (!sale) return { enabled: isEnabled(), batchPerHour: batchSize(), sale: null };
    const key = keyFor(sale.couponId);
    const [waiting, sent, sentPaying] = await Promise.all([
        db.collection('users').countDocuments(candidateFilter(key)),
        db.collection('users').countDocuments({ [`lifecycleEmails.${key}`]: { $exists: true } }),
        // Roughly the paid version: accounts that pay now (Basic or Plus).
        db.collection('users').countDocuments({ [`lifecycleEmails.${key}`]: { $exists: true }, tier: { $gt: 0 } }),
    ]);
    return { enabled: isEnabled(), batchPerHour: batchSize(), sale, waiting, sent, sentPaying, sentFree: sent - sentPaying };
};

const startSaleEmailScheduler = () => {
    if (process.env.SALE_EMAIL_ENABLED !== 'true') return null;
    if (!isEnabled()) {
        console.warn('Sale email: SALE_EMAIL_ENABLED is set but EMAIL_ENABLED or the unsubscribe secret is missing; not starting.');
        return null;
    }
    let running = false;
    const tick = async () => {
        if (running || !isEnabled()) return;
        running = true;
        try {
            const s = await runSaleEmails();
            if (s.sale) console.log(`Sale email (${s.sale}): paid=${s.paid} free=${s.free} failed=${s.failed} skipped=${s.skipped}`);
        } catch (error) {
            console.error('Sale email run failed:', error);
        } finally {
            running = false;
        }
    };
    const first = setTimeout(tick, FIRST_RUN_DELAY_MS);
    const interval = setInterval(tick, RUN_INTERVAL_MS);
    console.log(`Sale email: scheduler started (${batchSize()} an hour while a sale runs)`);
    return { stop: () => { clearTimeout(first); clearInterval(interval); } };
};

module.exports = {
    SAMPLE_SALE,
    FROM_NAME,
    LAST_DAY_STEP_BACK_MS,
    candidateFilter,
    makeSender,
    loadOffer,
    isEnabled,
    batchSize,
    keyFor,
    endLabel,
    saleData,
    isSubscriber,
    skipReason,
    emailFor,
    runSaleEmails,
    sendSaleTest,
    saleEmailStatus,
    startSaleEmailScheduler,
};
