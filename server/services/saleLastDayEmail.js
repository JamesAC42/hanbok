// One "last day" reminder for a Lifetime Plus sale, from James, on the sale's
// final day. Goes only to free learners who used Hanbok in the last
// SALE_LAST_DAY_ACTIVE_DAYS days (default 30): anything that counts as active
// in the admin stats (a breakdown, a review, a saved word or sentence, Speak,
// Compose...). Skips anyone who owns Lifetime, pays or is on a trial (tier above
// 0 or a live subscription), opted out of marketing email, or signed up by
// email and never verified.
//
// OFF unless SALE_LAST_DAY_EMAIL_ENABLED=true, EMAIL_ENABLED=true and an
// unsubscribe secret is set. It sends only while a sale runs, from 15 hours
// before the sale's end (9:59 AM Eastern for the New Year sale) until 3 hours
// before it, SALE_EMAIL_BATCH an hour (default 40), so it stays under the
// mailbox's sending limit. Each account gets it once per sale
// (lifecycleEmails.saleLast_<couponId>). Progress and the number of people it
// would reach: /api/admin/sale-email/status (lastDay).

const { getUnsubscribeSecret, renderEmail } = require('./lifecycleEmails');
const {
    saleData, skipReason, batchSize, candidateFilter, makeSender, loadOffer, LAST_DAY_STEP_BACK_MS,
} = require('./saleEmail');

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const START_BEFORE_END_MS = 15 * HOUR_MS;
const STOP_BEFORE_END_MS = 3 * HOUR_MS;
const DEFAULT_ACTIVE_DAYS = 30;
const SEND_DELAY_MS = 3000;
const RUN_INTERVAL_MS = HOUR_MS;
const FIRST_RUN_DELAY_MS = 5 * 60 * 1000;
const ET = 'America/New_York';

const isEnabled = (env = process.env) =>
    env.SALE_LAST_DAY_EMAIL_ENABLED === 'true' &&
    env.EMAIL_ENABLED === 'true' &&
    !!getUnsubscribeSecret(env);

const activeDays = (env = process.env) => {
    const n = parseInt(env.SALE_LAST_DAY_ACTIVE_DAYS, 10);
    return Number.isNaN(n) || n <= 0 ? DEFAULT_ACTIVE_DAYS : Math.min(n, 365);
};

const keyFor = (couponId) => `saleLast_${String(couponId).replace(/[^A-Za-z0-9_-]/g, '')}`;

// When the reminder may go out: { startsAt, stopsAt } as Dates, or null.
const sendWindow = (endsAt) => {
    const end = new Date(endsAt).getTime();
    if (!Number.isFinite(end)) return null;
    return { startsAt: new Date(end - START_BEFORE_END_MS), stopsAt: new Date(end - STOP_BEFORE_END_MS) };
};

const inWindow = (now, endsAt) => {
    const w = sendWindow(endsAt);
    return !!w && now >= w.startsAt && now < w.stopsAt;
};

// Year, month, day of an instant in Eastern time.
const etParts = (ms) => {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: ET, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' })
        .formatToParts(new Date(ms))
        .reduce((o, p) => ({ ...o, [p.type]: Number(p.value) }), {});
    return parts;
};

// The instant Eastern midnight ends a given Eastern day (EST or EDT).
const etMidnightAfter = ({ year, month, day }) => {
    for (const offsetHours of [5, 4]) {
        const ms = Date.UTC(year, month - 1, day + 1, offsetHours);
        if (etParts(ms).hour === 0) return ms;
    }
    return Date.UTC(year, month - 1, day + 1, 5);
};

// When the price goes back up, as the email says it: "midnight Eastern time
// (9 PM Pacific)" when the coupon runs at least to the end of the last day in
// Eastern time, so nobody on the US east coast is told a time after the sale
// stops. Otherwise the exact Eastern time, e.g. "11:00 PM Eastern time".
const closesLabel = (endsAt) => {
    const end = new Date(endsAt).getTime();
    if (!Number.isFinite(end)) return null;
    const lastDay = etParts(end - LAST_DAY_STEP_BACK_MS);
    if (end >= etMidnightAfter(lastDay)) return 'midnight Eastern time (9 PM Pacific)';
    return `${new Date(end).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: ET })} Eastern time`;
};

// What the reminder says about the running sale, or null when none is running.
const lastDayData = (offer) => {
    const sale = saleData(offer);
    if (!sale) return null;
    return { ...sale, closes: closesLabel(offer.sale.endsAt), endsAt: offer.sale.endsAt };
};

const SAMPLE_LAST_DAY = {
    couponId: 'sample', name: 'New Year sale', price: '$149', was: '$199', ends: 'January 2',
    closes: 'midnight Eastern time (9 PM Pacific)',
};

// ---------- DB layer ----------

const getDb = () => require('../database').getDb();

const USER_PROJECTION = {
    userId: 1, name: 1, email: 1, verified: 1, googleId: 1, tier: 1, emailPrefs: 1,
    dateCreated: 1, lifecycleEmails: 1, lifetime: 1, 'subscription.status': 1,
};

// Free accounts only: no paid tier and no live (or trialing, or past due)
// subscription, on top of the sale email's own rules.
const freeFilter = (key) => ({
    ...candidateFilter(key),
    tier: { $not: { $gt: 0 } },
    'subscription.status': { $nin: ['active', 'trialing', 'past_due'] },
});

const activeUserIds = async (db, now, days) => {
    const { distinctActiveUsers } = require('../controllers/admin/stats');
    return [...await distinctActiveUsers(db, new Date(now.getTime() - days * DAY_MS), now)];
};

const findCandidates = async (db, key, { now, days, limit, active }) => {
    const ids = active || await activeUserIds(db, now, days);
    if (ids.length === 0) return [];
    return (await db.collection('users')
        .find({ ...freeFilter(key), userId: { $in: ids } })
        .project(USER_PROJECTION)
        .sort({ dateCreated: -1 })
        .limit(limit * 2)
        .toArray()).filter((u) => !skipReason(u, key)).slice(0, limit);
};

const claimSend = async (db, userId, key, now) => {
    const result = await db.collection('users').updateOne(
        { userId, ...freeFilter(key) },
        { $set: { [`lifecycleEmails.${key}`]: now } }
    );
    return result.modifiedCount === 1;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const runLastDayEmails = async ({
    db = getDb(),
    now = new Date(),
    cap = batchSize(),
    days = activeDays(),
    delayMs = SEND_DELAY_MS,
    secret = getUnsubscribeSecret(),
    offer,
    active,
    send,
} = {}) => {
    const summary = { sent: 0, failed: 0, skipped: 0, sale: null, inWindow: false };
    const sale = lastDayData(offer === undefined ? await loadOffer() : offer);
    if (!sale) return summary;
    summary.sale = sale.couponId;
    if (!inWindow(now, sale.endsAt)) return summary;
    summary.inWindow = true;
    const key = keyFor(sale.couponId);
    const due = await findCandidates(db, key, { now, days, limit: cap, active });
    if (due.length === 0) return summary;

    const sendMail = send || await makeSender();
    for (const user of due) {
        if (!(await claimSend(db, user.userId, key, now))) { summary.skipped++; continue; }
        try {
            const mail = renderEmail('lifetimeSaleLastDay', { name: user.name, userId: user.userId, secret, data: sale });
            await sendMail({ to: user.email, ...mail });
            summary.sent++;
        } catch (error) {
            summary.failed++;
            console.error(`Last-day sale email to user ${user.userId} failed:`, error.message);
            await db.collection('users').updateOne(
                { userId: user.userId },
                { $unset: { [`lifecycleEmails.${key}`]: '' } }
            ).catch(() => {});
        }
        if (delayMs > 0) await sleep(delayMs);
    }
    return summary;
};

// For /api/admin/sale-email/status: when it would send, and to how many.
const lastDayStatus = async ({ db = getDb(), now = new Date(), days = activeDays(), offer } = {}) => {
    const base = { enabled: isEnabled(), activeDays: days, batchPerHour: batchSize() };
    const sale = lastDayData(offer === undefined ? await loadOffer().catch(() => null) : offer);
    if (!sale) return { ...base, sale: null };
    const key = keyFor(sale.couponId);
    const ids = await activeUserIds(db, now, days);
    const [waiting, sent] = await Promise.all([
        ids.length ? db.collection('users').countDocuments({ ...freeFilter(key), userId: { $in: ids } }) : 0,
        db.collection('users').countDocuments({ [`lifecycleEmails.${key}`]: { $exists: true } }),
    ]);
    const w = sendWindow(sale.endsAt);
    return { ...base, closes: sale.closes, startsAt: w.startsAt, stopsAt: w.stopsAt, waiting, sent };
};

const startLastDayEmailScheduler = () => {
    if (process.env.SALE_LAST_DAY_EMAIL_ENABLED !== 'true') return null;
    if (!isEnabled()) {
        console.warn('Last-day sale email: SALE_LAST_DAY_EMAIL_ENABLED is set but EMAIL_ENABLED or the unsubscribe secret is missing; not starting.');
        return null;
    }
    let running = false;
    const tick = async () => {
        if (running || !isEnabled()) return;
        running = true;
        try {
            const s = await runLastDayEmails();
            if (s.inWindow) console.log(`Last-day sale email (${s.sale}): sent=${s.sent} failed=${s.failed} skipped=${s.skipped}`);
        } catch (error) {
            console.error('Last-day sale email run failed:', error);
        } finally {
            running = false;
        }
    };
    const first = setTimeout(tick, FIRST_RUN_DELAY_MS);
    const interval = setInterval(tick, RUN_INTERVAL_MS);
    console.log(`Last-day sale email: scheduler started (free learners active in ${activeDays()} days, ${batchSize()} an hour on the sale's last day)`);
    return { stop: () => { clearTimeout(first); clearInterval(interval); } };
};

module.exports = {
    SAMPLE_LAST_DAY,
    isEnabled,
    activeDays,
    keyFor,
    sendWindow,
    inWindow,
    closesLabel,
    lastDayData,
    freeFilter,
    runLastDayEmails,
    lastDayStatus,
    startLastDayEmailScheduler,
};
