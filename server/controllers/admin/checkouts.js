// What happened to the Stripe Checkout pages we opened: which plan, from which
// button, and whether they were finished. Umami only counts the tap on the
// button, and ad blockers hide some of those. Counts only, no names or emails.
// Admin accounts are left out, so our own test checkouts don't count.
const { isLifetimePrice } = require('../../utils/lifetime');
const ADMIN_EMAILS = require('../../lib/adminEmails');

const DAY = 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 2000;

const PLAN_BY_PRICE = {
    price_1QtBf2Dv6kE7Gatasq6pq1Tc: 'plusMonthly',
    price_1RjhBODv6kE7GatajkAfu5cB: 'plusYearly',
    price_1R94kODv6kE7Gata9Zwzvvom: 'basicMonthly',
    price_1Rjh9EDv6kE7GataEdXl4ICx: 'basicYearly',
    price_1R5e8hDv6kE7Gata5CKPAu0Z: 'sentencePack',
};
const planOf = (session) => {
    const priceId = session.metadata?.priceId;
    if (session.metadata?.lifetime === 'true' || (priceId && isLifetimePrice(priceId))) return 'lifetime';
    return PLAN_BY_PRICE[priceId] || 'other';
};

// Opened and finished, in Checkout pages and in people: someone who opens the
// page three times and pays once is one person who finished.
const tally = (rows) => ({
    opened: rows.length,
    finished: rows.filter((r) => r.finished).length,
    people: new Set(rows.map((r) => r.userId)).size,
    peopleFinished: new Set(rows.filter((r) => r.finished).map((r) => r.userId)).size,
});
const tallyBy = (rows, key) => {
    const groups = new Map();
    for (const row of rows) groups.set(row[key], [...(groups.get(row[key]) || []), row]);
    return Object.fromEntries([...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, own]) => [k, tally(own)]));
};

// sessions: Stripe Checkout sessions. users: Map of userId -> { dateCreated, admin }.
const checkoutsFrom = (sessions, users, { now = Date.now(), days }) => {
    const rows = sessions
        .filter((s) => s.created * 1000 >= now - days * DAY)
        .map((s) => {
            const userId = parseInt(s.client_reference_id, 10);
            const user = users.get(userId);
            const joined = user?.dateCreated ? new Date(user.dateCreated).getTime() : null;
            return {
                userId,
                admin: !!user?.admin,
                plan: planOf(s),
                button: s.metadata?.checkoutSource || 'unknown',
                trial: s.metadata?.trial === 'true' ? 'trial' : 'noTrial',
                account: joined === null ? 'unknown' : s.created * 1000 - joined < DAY ? 'firstDay' : 'older',
                finished: s.status === 'complete',
            };
        })
        .filter((r) => !r.admin);
    const plans = rows.filter((r) => /^(plus|basic)/.test(r.plan));
    return {
        ...tally(rows),
        byPlan: tallyBy(rows, 'plan'),
        // Lifetime by button, e.g. weeklyLimit = the weekly limit popup
        lifetimeByButton: tallyBy(rows.filter((r) => r.plan === 'lifetime'), 'button'),
        // Subscriptions only
        subscriptions: { ...tally(plans), byButton: tallyBy(plans, 'button'), byTrial: tallyBy(plans, 'trial'), byAccount: tallyBy(plans, 'account') },
    };
};

// The "your free days are still here" email (services/checkoutRecovery): how
// many went out, and how many of those people have a plan from after it.
const recoveryFrom = (users, { now = Date.now(), days }) => {
    const sent = users.filter((u) => new Date(u.trialEmails.checkoutRecovery).getTime() >= now - days * DAY);
    return {
        sent: sent.length,
        subscribedAfter: sent.filter((u) => u.subscription?.startDate
            && new Date(u.subscription.startDate) > new Date(u.trialEmails.checkoutRecovery)).length,
    };
};

const buildCheckouts = async (db, now = new Date()) => {
    const { getStripe } = require('./revenue');
    const stripe = getStripe();
    if (!stripe) return null;
    const at = now.getTime();
    const since = new Date(at - 30 * DAY);
    const sessions = [];
    for await (const s of stripe.checkout.sessions.list({ created: { gte: Math.floor(since.getTime() / 1000) }, limit: 100 })) {
        sessions.push(s);
        if (sessions.length >= MAX_SESSIONS) break;
    }
    const ids = [...new Set(sessions.map((s) => parseInt(s.client_reference_id, 10)).filter((id) => !Number.isNaN(id)))];
    const collection = db.collection('users');
    const [docs, emailed] = await Promise.all([
        collection.find({ userId: { $in: ids } }, { projection: { _id: 0, userId: 1, email: 1, dateCreated: 1 } }).toArray(),
        collection.find(
            { 'trialEmails.checkoutRecovery': { $gte: since } },
            { projection: { _id: 0, 'trialEmails.checkoutRecovery': 1, 'subscription.startDate': 1 } },
        ).toArray(),
    ]);
    const users = new Map(docs.map((u) => [u.userId, {
        dateCreated: u.dateCreated,
        admin: ADMIN_EMAILS.includes(String(u.email || '').toLowerCase()),
    }]));
    const windowOf = (days) => ({
        ...checkoutsFrom(sessions, users, { now: at, days }),
        recoveryEmail: recoveryFrom(emailed, { now: at, days }),
    });
    return { '7d': windowOf(7), '14d': windowOf(14), '30d': windowOf(30) };
};

module.exports = { buildCheckouts, checkoutsFrom, recoveryFrom };
