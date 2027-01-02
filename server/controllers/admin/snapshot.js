// A daily growth snapshot for the scorecard: revenue, signups, the learner
// funnel, engagement, traffic and signup sources in one JSON document with no
// names or emails in it. A scheduled job outside the server fetches it with a
// shared token (METRICS_TOKEN in server/.env) and keeps the history.
const crypto = require('crypto');
const { getDb } = require('../../database');
const { createTtlCache } = require('../../lib/ttlCache');
const { buildOverview, buildEngagement } = require('./stats');
const { buildRevenue } = require('./revenue');
const { buildCheckouts } = require('./checkouts');
const { buildPayers } = require('./payers');
const { lifetimeNeedsAttention } = require('../../utils/lifetimeCheckout');
const { buildCompose, snapshotFrom: composeFrom, planTable: composePlans } = require('./composeStats');
const { summarizeAppInstalls } = require('./appInstallStats');
const { buildAiCosts } = require('./aiCosts');
const { PAYING_EXPR, PAYING_PROJECTION, isPaying } = require('../../utils/autoTrial');
const { giftEndsAt } = require('../../utils/giftPlus');
const { markCommon } = require('../../utils/commonText');
const { isStarterLine } = require('../../utils/onboarding');
const { invitesEnabled, cardAudience } = require('../../utils/invites');
const { buildTraffic, buildEventBreakdown, isConfigured: umamiConfigured } = require('./traffic');
const lifecycleEmails = require('../../services/lifecycleEmails');
const morningEmails = require('../../services/morningEmails');
const reviewEmails = require('../../services/reviewEmails');
const { workbookEmailStatus } = require('../../services/workbookEmail');
const gumroadSales = require('../../services/gumroadSales');

const DAY = 24 * 60 * 60 * 1000;
const SCHEMA_VERSION = 1;
const SEARCH_ENGINES = /(^|\.)(google|bing|duckduckgo|yahoo|naver|daum|ecosia|yandex|baidu|brave|startpage|qwant)\./i;

const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();

// Lets the request through only with `Authorization: Bearer <METRICS_TOKEN>`.
// Without METRICS_TOKEN set the endpoint does not exist.
const requireMetricsToken = (req, res, next) => {
    const expected = process.env.METRICS_TOKEN;
    if (!expected) return res.status(404).json({ success: false, error: 'Not found' });
    const header = req.get('authorization') || '';
    const given = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!given || !crypto.timingSafeEqual(digest(given), digest(expected))) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
    }
    next();
};

const sumWhere = (rows, test) => rows.filter((row) => test(row.label)).reduce((sum, row) => sum + row.value, 0);

const referrerHost = (label) => String(label || '').replace(/^https?:\/\//, '').split('/')[0].replace(/^www\./, '');

// Search-driven traffic: visits arriving from search engines, and views of the
// pages SEO work targets (Learn articles and lyric study notes).
const seoFrom = (traffic) => ({
    searchReferrals: sumWhere(traffic.referrers, (label) => SEARCH_ENGINES.test(`${referrerHost(label)}.`)),
    learnViews: sumWhere(traffic.pages, (label) => label === '/learn' || label.startsWith('/learn/')),
    lyricsViews: sumWhere(traffic.pages, (label) => label === '/lyrics' || label.startsWith('/lyrics/')),
});

const periodFrom = (overview) => ({
    signups: overview.kpis.signups.value,
    signupsPrev: overview.kpis.signups.prev,
    active: overview.kpis.active.value,
    activePrev: overview.kpis.active.prev,
    sentences: overview.kpis.sentences.value,
    sentencesPrev: overview.kpis.sentences.prev,
    anonSentences: overview.kpis.sentences.anon,
    paidFromCohort: overview.kpis.paidFromCohort,
    funnel: overview.funnel,
    heardFrom: overview.sources.heardFrom,
    heardFromUnknown: overview.sources.heardFromUnknown,
    utm: overview.sources.utm,
    referrers: overview.sources.referrers,
    languages: overview.languages,
});

const revenueFrom = (week, month) => {
    if (!week.available) return { available: false, reason: week.reason };
    return {
        available: true,
        currency: week.currency,
        mrr: Math.round(week.mrr),
        mrrList: Math.round(week.mrrList ?? week.mrr),
        paying: week.subscribers.paying,
        trialing: week.subscribers.trialing,
        pastDue: week.subscribers.pastDue,
        // Failed charges in the last 7 days (count only: no names in the outbox)
        failed7d: (week.failedPayments || []).length,
        failedAmount7d: (week.failedPayments || []).reduce((sum, p) => sum + p.amount, 0),
        cancelling: week.subscribers.cancelling,
        // People with 2+ live subscriptions at once, and how many extra (counts only)
        duplicateSubscriptions: week.subscribers.duplicates || null,
        // Cancel-page answers and retention-offer saves in the last 7 days.
        // Counts by reason only: the outbox commits snapshots to Git, so
        // customers' free-text comments stay in the admin Money tab.
        cancelReasons7d: (week.events || []).filter((e) => (e.type === 'cancelling' || e.type === 'cancelled') && e.why)
            .reduce((counts, e) => {
                const key = e.why.feedback || 'No reason picked';
                counts[key] = (counts[key] || 0) + 1;
                return counts;
            }, {}),
        saves7d: (week.events || []).filter((e) => e.type === 'saved').length,
        new7d: week.subscribers.newInRange,
        cancelled7d: week.subscribers.cancelledInRange,
        new30d: month.subscribers.newInRange,
        cancelled30d: month.subscribers.cancelledInRange,
        revenue7d: week.revenue.current,
        revenue30d: month.revenue.current,
        plans: week.plans.map((p) => ({ ...p, mrr: Math.round(p.mrr) })),
        mrrHistory: week.mrrHistory.map((m) => ({ ...m, mrr: Math.round(m.mrr) })),
    };
};

const trafficFrom = (traffic) => ({
    ...traffic.stats.current,
    prev: traffic.stats.prev,
    referrers: traffic.referrers,
    pages: traffic.pages.slice(0, 25),
    countries: traffic.countries,
    devices: traffic.devices,
    events: traffic.events,
    seo: seoFrom(traffic),
    // Visitors with the likely bots taken out (see likelyBots in traffic.js);
    // null when Umami would not answer the filtered queries.
    likelyBotVisitors: traffic.likelyBots ? traffic.likelyBots.visitors : null,
    humanVisitors: traffic.likelyBots ? Math.max(0, traffic.stats.current.visitors - traffic.likelyBots.visitors) : null,
    likelyBots: traffic.likelyBots || null,
});

// The plan's scorecard (Dec 21): day by day in New York time, which is the
// time James reads it in, so the 9 AM line can say what happened yesterday.
const SCORECARD_TZ = 'America/New_York';
const SCORECARD_DAYS = 14;
const dayIn = (date, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(date));

// Pure part, for tests. signupDays: [{ day, signups }] already in SCORECARD_TZ;
// trialStarts: card trials (revenue events of type 'trial'); recentPayers:
// payers.recentPayers. Only counts, plans and prices: no names or ids.
const scorecardFrom = ({ now, signupDays = [], trialStarts = [], recentPayers = [] }) => {
    const days = [];
    for (let i = SCORECARD_DAYS - 1; i >= 0; i -= 1) days.push(dayIn(now.getTime() - i * DAY, SCORECARD_TZ));
    const signupsOn = new Map(signupDays.map((row) => [row.day, row.signups]));
    const byDay = days.map((day) => {
        const trials = trialStarts.filter((t) => dayIn(t.at, SCORECARD_TZ) === day);
        const payers = recentPayers.filter((p) => dayIn(p.firstPaidAt, SCORECARD_TZ) === day);
        return {
            day,
            signups: signupsOn.get(day) || 0,
            cardTrials: trials.length,
            newPayers: payers.length,
            newPayersFromTrial: payers.filter((p) => p.fromTrial).length,
            newPayerMonthly: payers.reduce((sum, p) => sum + (p.monthly || 0), 0),
        };
    });
    // The last 7 whole days (yesterday and the 6 before it).
    const week = byDay.slice(-8, -1);
    const sum = (key) => week.reduce((total, row) => total + row[key], 0);
    const newPayers = sum('newPayers');
    return {
        tz: SCORECARD_TZ,
        today: byDay[byDay.length - 1].day,
        days: byDay,
        last7: {
            from: week[0].day,
            to: week[week.length - 1].day,
            signups: sum('signups'),
            cardTrials: sum('cardTrials'),
            newPayers,
            // Average monthly price of new payers, in cents (yearly plans / 12).
            avgNewPayerMonthly: newPayers ? Math.round(sum('newPayerMonthly') / newPayers) : null,
        },
    };
};

const buildSignupDays = async (db, now) => db.collection('users').aggregate([
    { $match: { dateCreated: { $gte: new Date(now.getTime() - (SCORECARD_DAYS + 1) * DAY), $lt: now } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$dateCreated', timezone: SCORECARD_TZ } }, signups: { $sum: 1 } } },
]).toArray().then((rows) => rows.map((row) => ({ day: row._id, signups: row.signups })));

// Signups in the last 30 days by where they came from, with how many now pay.
const buildChannels = async (db, now) => {
    const rows = await db.collection('users').aggregate([
        { $match: { dateCreated: { $gte: new Date(now.getTime() - 30 * DAY), $lt: now } } },
        { $group: {
            _id: {
                source: { $ifNull: ['$attribution.utm_source', null] },
                campaign: { $ifNull: ['$attribution.utm_campaign', null] },
                // Outbox posts put the post id here, so signups can be joined to posts.csv.
                content: { $ifNull: ['$attribution.utm_content', null] },
                heardFrom: { $ifNull: ['$attribution.heardFrom', null] },
            },
            users: { $sum: 1 },
            paid: { $sum: { $cond: [PAYING_EXPR, 1, 0] } },
        } },
        { $sort: { users: -1 } },
    ]).toArray();
    return rows.map((row) => ({ ...row._id, users: row.users, paid: row.paid }));
};

// No-card Plus trials (AUTO_TRIAL_ENABLED): how many are running, how many
// ended in the last 30 days, and how many of those accounts now subscribe.
const buildAutoTrials = async (db, now) => {
    const users = db.collection('users');
    const since = new Date(now.getTime() - 30 * DAY);
    const subscribed = { 'subscription.stripeSubscriptionId': { $exists: true } };
    const returning = { 'autoTrial.source': 'returning' };
    const [active, started30d, converted30d, returningStarted30d, returningConverted30d] = await Promise.all([
        users.countDocuments({ 'autoTrial.endsAt': { $gt: now }, 'autoTrial.expiredAt': { $exists: false }, 'subscription.stripeSubscriptionId': { $exists: false } }),
        users.countDocuments({ 'autoTrial.startedAt': { $gte: since } }),
        users.countDocuments({ 'autoTrial.startedAt': { $gte: since }, ...subscribed, tier: { $gt: 0 } }),
        users.countDocuments({ 'autoTrial.startedAt': { $gte: since }, ...returning }),
        users.countDocuments({ 'autoTrial.startedAt': { $gte: since }, ...returning, ...subscribed, tier: { $gt: 0 } }),
    ]);
    // started30d/converted30d include the returning-user trials
    return { active, started30d, converted30d, returningStarted30d, returningConverted30d };
};

// How hard people lean on the free allowance, to tell whether the 10-a-week
// limit is ever felt. Pure part first so tests can feed it rows.
const USAGE_BUCKETS = [['1-2', 1, 2], ['3-5', 3, 5], ['6-9', 6, 9], ['10+', 10, Infinity]];
const TRIAL_BUCKETS = [['0', 0, 0], ['1-4', 1, 4], ['5-9', 5, 9], ['10-19', 10, 19], ['20+', 20, Infinity]];
const bucketize = (counts, buckets) => Object.fromEntries(buckets.map(([label, lo, hi]) =>
    [label, counts.filter((n) => n >= lo && n <= hi).length]));

// weekRows: [{ userId, week, count }] (week = 0..3, 0 = the last 7 days)
// users: Map userId -> 'free' | 'trial' | 'paying'
// trialCounts: sentences analyzed during each ended trial
const usageDepthFrom = (weekRows, users, trialCounts) => {
    const groups = { free: [], trial: [], paying: [] };
    for (const row of weekRows) {
        const group = users.get(row.userId);
        if (groups[group]) groups[group].push(row.count);
    }
    const summary = (counts) => ({
        userWeeks: counts.length,
        ...bucketize(counts, USAGE_BUCKETS),
        median: counts.length ? [...counts].sort((a, b) => a - b)[Math.floor(counts.length / 2)] : 0,
    });
    return {
        // One entry per person per active week, over the last 4 weeks
        weekly: { free: summary(groups.free), trial: summary(groups.trial), paying: summary(groups.paying) },
        // Breakdowns made during each no-card trial that ended in the last 30 days
        endedTrials: { count: trialCounts.length, ...bucketize(trialCounts, TRIAL_BUCKETS) },
    };
};

const buildUsageDepth = async (db, now) => {
    const since = new Date(now.getTime() - 28 * DAY);
    const weekRows = await db.collection('sentences').aggregate([
        { $match: { dateCreated: { $gte: since }, userId: { $type: 'number' } } },
        { $group: { _id: { userId: '$userId', week: { $floor: { $divide: [{ $subtract: [now, '$dateCreated'] }, 7 * DAY] } } }, count: { $sum: 1 } } },
        { $project: { _id: 0, userId: '$_id.userId', week: '$_id.week', count: 1 } },
    ]).toArray();
    const ids = [...new Set(weekRows.map((r) => r.userId))];
    const docs = await db.collection('users').find(
        { userId: { $in: ids } },
        { projection: { userId: 1, ...PAYING_PROJECTION } },
    ).toArray();
    const users = new Map(docs.map((u) => {
        const onTrial = u.autoTrial && !u.autoTrial.expiredAt && new Date(u.autoTrial.endsAt) > now && !u.subscription?.stripeSubscriptionId;
        return [u.userId, onTrial || giftEndsAt(u) ? 'trial' : u.tier > 0 ? 'paying' : 'free'];
    }));
    const ended = await db.collection('users').find(
        { 'autoTrial.expiredAt': { $gte: new Date(now.getTime() - 30 * DAY) } },
        { projection: { userId: 1, autoTrial: 1 } },
    ).toArray();
    const trialCounts = await Promise.all(ended.map((u) => db.collection('sentences').countDocuments({
        userId: u.userId,
        dateCreated: { $gte: new Date(u.autoTrial.startedAt), $lte: new Date(u.autoTrial.expiredAt) },
    })));
    return usageDepthFrom(weekRows, users, trialCounts);
};

// Each section is computed on its own so one failing source (Stripe, Umami)
// leaves the rest of the snapshot intact and is listed under `errors`.
// People sent each lifecycle email in the last day and week (users.lifecycleEmails.<type>
// holds when that email last went to them). `enabled` says whether the hourly sender can run at all.
const buildEmails = async (db, now = new Date()) => {
    const types = lifecycleEmails.EMAIL_TYPES;
    const since = (days) => new Date(now.getTime() - days * DAY);
    const users = db.collection('users');
    const counts = await Promise.all(types.flatMap((type) => [1, 7].map((days) =>
        users.countDocuments({ [`lifecycleEmails.${type}`]: { $gte: since(days) } }))));
    const sent = { '24h': {}, '7d': {} };
    types.forEach((type, i) => {
        sent['24h'][type] = counts[i * 2];
        sent['7d'][type] = counts[i * 2 + 1];
    });
    const [review, next, day3] = await Promise.all([
        buildReviewEmails(db, now),
        // Never let these newer reads hide the send counts above
        buildNextEmail(db, now).catch((error) => ({ error: error.message })),
        buildDay3Email(db, now).catch((error) => ({ error: error.message })),
    ]);
    sent['24h'].review = review.sent24h;
    sent['7d'].review = review.sent7d;
    return { enabled: lifecycleEmails.isEnabled(), sent, review: review.detail, next, day3 };
};

// Do people come back for a second breakdown? (services/lifecycleEmails.js
// sends the "next" email a day after sign-up to anyone with 0 or 1.)
// followUp: of the next emails sent 3 to 10 days ago, by how many breakdowns
// the person had when it went out, how many made another within 72 hours.
// weeks: sign-ups by UTC week (Monday) over the last 9 weeks; oneFirstDay =
// exactly one breakdown in their first 24 hours, cameBack = of those, a
// breakdown 24 hours to 8 days after sign-up. Weeks before 2026-12-15 had no
// next email, so they are the baseline. complete = every account in the
// week is 8+ days old.
const NEXT_WEEKS = 9;
const weekStartUtc = (date) => {
    const d = new Date(date);
    const day = (d.getUTCDay() + 6) % 7; // Monday = 0
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
};
const nextEmailFrom = ({ emailed, cohort, sentences, now }) => {
    const byUser = new Map();
    for (const s of sentences) {
        if (!byUser.has(s.userId)) byUser.set(s.userId, []);
        byUser.get(s.userId).push(new Date(s.dateCreated).getTime());
    }
    const times = (userId) => byUser.get(userId) || [];

    const followUp = {};
    for (const u of emailed) {
        const at = new Date(u.lifecycleEmails.next).getTime();
        const before = times(u.userId).filter((t) => t < at).length;
        const key = before >= 2 ? '2+' : String(before);
        const row = followUp[key] || (followUp[key] = { sent: 0, brokeDownIn72h: 0 });
        row.sent++;
        if (times(u.userId).some((t) => t > at && t <= at + 3 * DAY)) row.brokeDownIn72h++;
    }

    const weeks = new Map();
    const firstWeek = weekStartUtc(new Date(now.getTime() - (NEXT_WEEKS - 1) * 7 * DAY)).getTime();
    for (let t = firstWeek; t <= now.getTime(); t += 7 * DAY) {
        weeks.set(t, { week: new Date(t).toISOString().slice(0, 10), signups: 0, oneFirstDay: 0, cameBack: 0, complete: true });
    }
    for (const u of cohort) {
        const created = new Date(u.dateCreated).getTime();
        const row = weeks.get(weekStartUtc(u.dateCreated).getTime());
        if (!row) continue;
        row.signups++;
        if (created + 8 * DAY > now.getTime()) row.complete = false;
        const mine = times(u.userId);
        if (mine.filter((t) => t >= created && t < created + DAY).length !== 1) continue;
        row.oneFirstDay++;
        if (mine.some((t) => t >= created + DAY && t < created + 8 * DAY)) row.cameBack++;
    }
    return { followUp, weeks: [...weeks.values()] };
};
const buildNextEmail = async (db, now = new Date()) => {
    const users = db.collection('users');
    const from = weekStartUtc(new Date(now.getTime() - (NEXT_WEEKS - 1) * 7 * DAY));
    const [emailed, cohort] = await Promise.all([
        users.find(
            { 'lifecycleEmails.next': { $gte: new Date(now.getTime() - 10 * DAY), $lt: new Date(now.getTime() - 3 * DAY) } },
            { projection: { userId: 1, lifecycleEmails: 1 } },
        ).toArray(),
        users.find({ dateCreated: { $gte: from } }, { projection: { userId: 1, dateCreated: 1 } }).toArray(),
    ]);
    const ids = [...new Set([...emailed, ...cohort].map((u) => u.userId))];
    const sentences = ids.length === 0 ? [] : await db.collection('sentences').find(
        { userId: { $in: ids }, dateCreated: { $gte: from } },
        { projection: { userId: 1, dateCreated: 1 } },
    ).toArray();
    return nextEmailFrom({ emailed, cohort, sentences, now });
};

// Day-3 email (services/lifecycleEmails.js): of those sent 3 to 10 days ago,
// by copy version (users.lifecycleVersions.day3; none = 1), how many made a
// breakdown within 72 hours of it.
const day3EmailFrom = ({ emailed, sentences }) => {
    const followUp = {};
    for (const u of emailed) {
        const at = new Date(u.lifecycleEmails.day3).getTime();
        const v = String(u.lifecycleVersions?.day3 || 1);
        const row = followUp[v] || (followUp[v] = { sent: 0, brokeDownIn72h: 0 });
        row.sent++;
        if (sentences.some((s) => s.userId === u.userId && new Date(s.dateCreated).getTime() > at
            && new Date(s.dateCreated).getTime() <= at + 3 * DAY)) row.brokeDownIn72h++;
    }
    return { followUp };
};
const buildDay3Email = async (db, now = new Date()) => {
    const emailed = await db.collection('users').find(
        { 'lifecycleEmails.day3': { $gte: new Date(now.getTime() - 10 * DAY), $lt: new Date(now.getTime() - 3 * DAY) } },
        { projection: { userId: 1, lifecycleEmails: 1, lifecycleVersions: 1 } },
    ).toArray();
    const sentences = emailed.length === 0 ? [] : await db.collection('sentences').find(
        { userId: { $in: emailed.map((u) => u.userId) }, dateCreated: { $gte: new Date(now.getTime() - 10 * DAY) } },
        { projection: { userId: 1, dateCreated: 1 } },
    ).toArray();
    return day3EmailFrom({ emailed, sentences });
};

// Review reminders (services/reviewEmails.js), from email_log (one row per send,
// so these count emails, not people). reviewedIn48h: of the reminders sent 2 to
// 9 days ago, how many were followed by a review within 48 hours. stopped:
// everyone who has used the "Stop review reminders" link.
const buildReviewEmails = async (db, now = new Date()) => {
    const at = (ms) => new Date(now.getTime() - ms);
    const log = db.collection('email_log');
    const [sent24h, sent7d, people7d, settled, stopped] = await Promise.all([
        log.countDocuments({ type: 'review', sentAt: { $gte: at(DAY) } }),
        log.countDocuments({ type: 'review', sentAt: { $gte: at(7 * DAY) } }),
        log.distinct('userId', { type: 'review', sentAt: { $gte: at(7 * DAY) } }).then((ids) => ids.length),
        log.find({ type: 'review', sentAt: { $gte: at(9 * DAY), $lt: at(2 * DAY) } }, { projection: { userId: 1, sentAt: 1, v: 1 } }).toArray(),
        db.collection('users').countDocuments({ 'emailPrefs.reviewReminders': false }),
    ]);
    let reviewed = 0;
    // The same split by copy version (email_log.v; rows before v2 have none = 1)
    const byVersion = {};
    if (settled.length > 0) {
        const reviews = await db.collection('study_progress').find(
            { userId: { $in: [...new Set(settled.map((r) => r.userId))] }, lastUpdated: { $gte: at(9 * DAY) } },
            { projection: { userId: 1, lastUpdated: 1 } },
        ).toArray();
        for (const r of settled) {
            const hit = reviews.some((p) => p.userId === r.userId
                && new Date(p.lastUpdated) > new Date(r.sentAt)
                && new Date(p.lastUpdated) - new Date(r.sentAt) <= 2 * DAY);
            const row = byVersion[r.v || 1] || (byVersion[r.v || 1] = { sent: 0, reviewed: 0 });
            row.sent++;
            if (hit) { row.reviewed++; reviewed++; }
        }
    }
    return {
        sent24h,
        sent7d,
        detail: { enabled: reviewEmails.isEnabled(), people7d, reviewedIn48h: { sent: settled.length, reviewed, byVersion }, stopped },
    };
};

// First-run questions (utils/onboarding) for accounts made in the last 7 and
// 30 days: how many answered or skipped, what they picked, the morning email,
// and whether they came back on a later day (a breakdown, a saved word or a review).
// returned.savedDay0: those who saved a word on sign-up day (the review reminder's
// first audience). returned.fullWeek: only accounts whose first 7 days are over.
// sources / returned.doneBySource: where the questions opened (onboarding.source).
const tally = (values) => values.reduce((acc, v) => { if (v != null) acc[v] = (acc[v] || 0) + 1; return acc; }, {});
const utcDay = (d) => Math.floor(new Date(d).getTime() / DAY);
// Sentences marked common (ours) or not (the learner's own), without their text
const withCommon = async (db, sentences) => {
    const texts = [...new Set(sentences.map((s) => s.text).filter(Boolean))];
    const counts = texts.length === 0 ? [] : await db.collection('sentences').aggregate([
        { $match: { text: { $in: texts } } }, // index sentence_cache_lookup
        { $group: { _id: { text: '$text', userId: '$userId' }, n: { $sum: 1 } } },
    ]).toArray();
    return markCommon(sentences, counts);
};
const buildOnboarding = async (db, now = new Date()) => {
    const since30 = new Date(now.getTime() - 30 * DAY);
    const users = await db.collection('users').find(
        { dateCreated: { $gte: since30 } },
        { projection: { userId: 1, dateCreated: 1, onboarding: 1, morningEmail: 1, signupSheet: 1, dailyBonus: 1, dailyBonusUsed: 1, nextLine: 1, hasUsedFreeTrial: 1, ...PAYING_PROJECTION } },
    ).toArray();
    const ids = users.map((u) => u.userId);
    const [sentences, words, reviews] = ids.length === 0 ? [[], [], []] : await Promise.all([
        db.collection('sentences').find({ userId: { $in: ids }, dateCreated: { $gte: since30 } }, { projection: { userId: 1, dateCreated: 1, text: 1, originalLanguage: 1 } }).toArray(),
        db.collection('words').find({ userId: { $in: ids }, dateSaved: { $gte: since30 } }, { projection: { userId: 1, dateSaved: 1 } }).toArray(),
        db.collection('study_progress').find({ userId: { $in: ids }, lastUpdated: { $gte: since30 } }, { projection: { userId: 1, lastUpdated: 1 } }).toArray(),
    ]);
    const activeDays = new Map();
    for (const row of [
        ...sentences.map((r) => [r.userId, r.dateCreated]),
        ...words.map((r) => [r.userId, r.dateSaved]),
        ...reviews.map((r) => [r.userId, r.lastUpdated]),
    ]) {
        if (!activeDays.has(row[0])) activeDays.set(row[0], new Set());
        activeDays.get(row[0]).add(utcDay(row[1]));
    }
    const cameBack = (u) => [...(activeDays.get(u.userId) || [])].some((d) => d > utcDay(u.dateCreated) && d <= utcDay(u.dateCreated) + 7);
    // Saved a word on the day they signed up: the people the review reminder reaches first
    const savedDays = new Map();
    for (const r of words) {
        if (!savedDays.has(r.userId)) savedDays.set(r.userId, new Set());
        savedDays.get(r.userId).add(utcDay(r.dateSaved));
    }
    const savedDay0 = (u) => savedDays.get(u.userId)?.has(utcDay(u.dateCreated)) || false;
    const stateOf = (u) => u.onboarding?.state || 'none';
    // Broke down something other than the plan's lines after making the plan, that day
    const byId = new Map(users.map((u) => [u.userId, u]));
    const ranOwn = new Set();
    for (const s of sentences) {
        const u = byId.get(s.userId);
        const at = u?.onboarding?.ownLine && u.onboarding.at;
        if (!at || new Date(s.dateCreated) < new Date(at) || utcDay(s.dateCreated) !== utcDay(at)) continue;
        if (!isStarterLine(u, s.text, s.originalLanguage)) ranOwn.add(s.userId);
    }
    // Split on the box under a breakdown (utils/nextLine): who broke down a
    // sentence of their own in the 24 hours after signing up
    const firstDaySentences = sentences.filter((s) => {
        const u = byId.get(s.userId);
        const age = u?.nextLine ? new Date(s.dateCreated) - new Date(u.dateCreated) : -1;
        return age >= 0 && age < DAY;
    });
    const ranOwnDay1 = new Set((await withCommon(db, firstDaySentences)).filter((s) => !s.common).map((s) => s.userId));
    const forDays = (days) => {
        const list = users.filter((u) => new Date(u.dateCreated) >= new Date(now.getTime() - days * DAY));
        const done = list.filter((u) => stateOf(u) === 'done');
        // Only accounts at least a day old can have come back
        const old = list.filter((u) => utcDay(u.dateCreated) < utcDay(now));
        const returned = {};
        const count = (group) => ({ users: group.length, cameBack: group.filter(cameBack).length });
        for (const state of ['done', 'skipped', 'none']) {
            const group = old.filter((u) => stateOf(u) === state);
            returned[state] = { users: group.length, cameBack: group.filter(cameBack).length };
        }
        const savers = old.filter(savedDay0);
        returned.savedDay0 = { users: savers.length, cameBack: savers.filter(cameBack).length };
        // Accounts 8+ days old, so their whole first week is in: the week-1 return read
        const week = old.filter((u) => utcDay(u.dateCreated) + 7 < utcDay(now));
        returned.fullWeek = {
            all: count(week),
            none: count(week.filter((u) => stateOf(u) === 'none')),
            savedDay0: count(week.filter(savedDay0)),
        };
        // Plan-makers by where the questions opened (after_signup = signed up from a breakdown)
        const bySource = {};
        for (const u of old.filter((x) => stateOf(x) === 'done')) {
            const key = u.onboarding.source || 'unknown';
            (bySource[key] = bySource[key] || []).push(u);
        }
        returned.doneBySource = Object.fromEntries(Object.entries(bySource).map(([k, group]) => [k, count(group)]));
        // Trial sheet after sign-up split (utils/signupSheet): sign-ups, card trials
        // started, now paying, and came back (1+ day old / whole first week in) per half.
        const bySheet = {};
        for (const half of ['on', 'off']) {
            const group = list.filter((u) => u.signupSheet === half);
            bySheet[half] = {
                signups: group.length,
                cardTrials: group.filter((u) => u.hasUsedFreeTrial === true).length,
                paying: group.filter(isPaying).length,
                returned: count(group.filter((u) => old.includes(u))),
                fullWeek: count(group.filter((u) => week.includes(u))),
            };
        }
        // Daily extra breakdown split (utils/dailyBonus), drawn apart from the
        // sheet: the same counts, plus how many used an extra breakdown and how many
        // extra breakdowns they ran in all.
        const byBonus = {};
        for (const half of ['on', 'off']) {
            const group = list.filter((u) => u.dailyBonus === half);
            byBonus[half] = {
                signups: group.length,
                cardTrials: group.filter((u) => u.hasUsedFreeTrial === true).length,
                paying: group.filter(isPaying).length,
                usedBonus: group.filter((u) => (u.dailyBonusUsed || 0) > 0).length,
                bonusBreakdowns: group.reduce((n, u) => n + (u.dailyBonusUsed || 0), 0),
                returned: count(group.filter((u) => old.includes(u))),
                fullWeek: count(group.filter((u) => week.includes(u))),
            };
        }
        // End of the plan split (utils/onboarding ownLineFields): asked for their own
        // line first, or handed one of ours. ranOwn = broke down a sentence that isn't
        // one of the plan's lines, on the day they made the plan. Coming back is
        // counted from the plan too: some people make it days after signing up.
        const planDay = (u) => utcDay(u.onboarding.at || u.dateCreated);
        const cameBackAfterPlan = (group) => ({
            users: group.length,
            cameBack: group.filter((u) => [...(activeDays.get(u.userId) || [])].some((d) => d > planDay(u) && d <= planDay(u) + 7)).length,
        });
        const byOwnLine = {};
        for (const half of ['on', 'off']) {
            const group = done.filter((u) => u.onboarding.ownLine === half);
            byOwnLine[half] = {
                plans: group.length,
                ranOwn: group.filter((u) => ranOwn.has(u.userId)).length,
                cardTrials: group.filter((u) => u.hasUsedFreeTrial === true).length,
                paying: group.filter(isPaying).length,
                returned: cameBackAfterPlan(group.filter((u) => planDay(u) < utcDay(now))),
                fullWeek: cameBackAfterPlan(group.filter((u) => planDay(u) + 7 < utcDay(now))),
            };
        }
        // Box for the next sentence under a breakdown (utils/nextLine): ranOwn =
        // broke down a sentence of their own within a day of signing up.
        const byNextLine = {};
        for (const half of ['on', 'off']) {
            const group = list.filter((u) => u.nextLine === half);
            byNextLine[half] = {
                signups: group.length,
                ranOwn: group.filter((u) => ranOwnDay1.has(u.userId)).length,
                cardTrials: group.filter((u) => u.hasUsedFreeTrial === true).length,
                paying: group.filter(isPaying).length,
                returned: count(group.filter((u) => old.includes(u))),
                fullWeek: count(group.filter((u) => week.includes(u))),
            };
        }
        return {
            signups: list.length,
            states: tally(list.map(stateOf)),
            reasons: tally(done.flatMap((u) => u.onboarding.reasons || [])),
            levels: tally(done.map((u) => u.onboarding.level)),
            goals: tally(done.map((u) => u.onboarding.goal)),
            morningEmailOn: done.filter((u) => u.onboarding.morningEmail === true).length,
            // done or skipped, by where the questions opened
            sources: tally(list.filter((u) => stateOf(u) !== 'none').map((u) => `${stateOf(u)}:${u.onboarding.source || 'unknown'}`)),
            returned,
            bySheet,
            byBonus,
            byOwnLine,
            byNextLine,
        };
    };
    const morningSince = (ms) => users.filter((u) => u.morningEmail?.sentAt && new Date(u.morningEmail.sentAt) >= new Date(now.getTime() - ms)).length;
    return {
        '7d': forDays(7),
        '30d': forDays(30),
        // Learners (made in the last 30 days) whose latest morning email went out in the window
        morningEmails: { enabled: morningEmails.isEnabled(), '24h': morningSince(DAY), '7d': morningSince(7 * DAY) },
    };
};

// What new accounts did on their sign-up day, split by whether they came
// back on days 1 to 7 (a breakdown, saved word or review on a later UTC day,
// the same test as onboarding.returned). Accounts made 1 to 45 days ago;
// fullWeek only counts those whose first 7 days are over. Every bucket is
// { users, cameBack }. Aggregates only: no ids, names or text.
const FIRST_DAY_WINDOW = 45;
const firstDayFrom = ({ users, sentences, words, reviews, compose, speak, tutor, now }) => {
    const HOUR = 60 * 60 * 1000;
    const byUser = (rows, field) => {
        const map = new Map();
        for (const r of rows) {
            const t = new Date(r[field]).getTime();
            if (Number.isNaN(t)) continue;
            if (!map.has(r.userId)) map.set(r.userId, []);
            map.get(r.userId).push({ t, row: r });
        }
        return map;
    };
    const S = byUser(sentences, 'dateCreated');
    const W = byUser(words, 'dateSaved');
    const R = new Map();
    for (const card of reviews) {
        for (const entry of card.reviewHistory || []) {
            const t = new Date(entry?.date).getTime();
            if (Number.isNaN(t)) continue;
            if (!R.has(card.userId)) R.set(card.userId, []);
            R.get(card.userId).push({ t });
        }
    }
    const C = byUser(compose, 'createdAt');
    const P = byUser(speak, 'startedAt');
    const T = byUser(tutor, 'dateCreated');
    const get = (map, u) => map.get(u.userId) || [];
    // Day one = the rest of the sign-up day (UTC), plus the hour before sign-up for
    // breakdowns made signed out and claimed. It stops where "came back" starts
    // (a later UTC day), so a return the next morning never counts as a day-one habit.
    const first = (map, u) => {
        const c = new Date(u.dateCreated).getTime();
        const end = (utcDay(u.dateCreated) + 1) * DAY;
        return get(map, u).filter((x) => x.t >= c - HOUR && x.t < end);
    };
    const comeback = (u) => {
        const d0 = utcDay(u.dateCreated);
        const later = [
            ...get(S, u).map((x) => ({ d: utcDay(x.t), via: 'breakdown' })),
            ...get(W, u).map((x) => ({ d: utcDay(x.t), via: 'savedWord' })),
            ...get(R, u).map((x) => ({ d: utcDay(x.t), via: 'review' })),
        ].filter((x) => x.d > d0 && x.d <= d0 + 7).sort((a, b) => a.d - b.d);
        if (!later[0]) return null;
        // Did that first day back include a sentence of their own, or only ones we show people?
        const texts = get(S, u).filter((x) => utcDay(x.t) === later[0].d);
        const own = texts.some((x) => !x.row.common) ? 'own' : 'common';
        return { day: later[0].d - d0, via: later[0].via, ...(texts.length ? { sentence: own } : {}) };
    };
    const bucketCount = (n, edges) => {
        for (const [label, max] of edges) if (n <= max) return label;
        return edges[edges.length - 1][0];
    };
    const hostOf = (value) => {
        try { return new URL(value).hostname.replace(/^www\./, ''); } catch { return ''; }
    };
    const sourceOf = (u) => {
        const a = u.attribution || {};
        const utm = (a.utm_source || '').toLowerCase();
        const host = hostOf(a.referrer || '');
        const text = `${utm} ${host}`;
        if (/meta|facebook|instagram|fb\b|ig\b/.test(text)) return 'meta';
        if (/google/.test(text)) return 'google';
        if (/bing|duckduckgo|brave|yahoo|ecosia|yandex|coccoc|startpage/.test(text)) return 'otherSearch';
        if (/reddit/.test(text)) return 'reddit';
        if (/chatgpt|openai|perplexity|gemini|claude/.test(text)) return 'ai';
        if (/tiktok|youtube/.test(text)) return 'video';
        if (/email/.test(utm)) return 'email';
        return utm || host ? 'other' : 'unknown';
    };
    const landingOf = (u) => {
        const path = (u.attribution?.landingPath || '').split('?')[0];
        if (!path) return 'unknown';
        if (path === '/') return 'home';
        const top = path.split('/')[1] || '';
        if (/analyzer$/.test(top) || top === 'analyze') return 'analyzer';
        if (['phrases', 'lyrics', 'grammar', 'learn', 'korean-words', 'japanese-words', 'how-to-say', 'japanese', 'sentence', 'vs', 'alternatives'].includes(top)) return top;
        return 'other';
    };

    const features = (u) => {
        const s = first(S, u);
        const w = first(W, u);
        const all = [...s, ...w, ...first(R, u), ...first(C, u), ...first(P, u), ...first(T, u)].map((x) => x.t).sort((a, b) => a - b);
        const span = all.length ? (all[all.length - 1] - all[0]) / 60000 : null;
        let sessions = all.length ? 1 : 0;
        for (let i = 1; i < all.length; i++) if (all[i] - all[i - 1] > 30 * 60000) sessions++;
        const lang = s[0]?.row.originalLanguage;
        const c = new Date(u.dateCreated).getTime();
        return {
            breakdowns: bucketCount(s.length, [['0', 0], ['1', 1], ['2', 2], ['3', 3], ['4+', Infinity]]),
            savedWords: bucketCount(w.length, [['0', 0], ['1-2', 2], ['3+', Infinity]]),
            reviewed: first(R, u).length > 0 ? 'yes' : 'no',
            composed: first(C, u).length > 0 ? 'yes' : 'no',
            spoke: first(P, u).length > 0 ? 'yes' : 'no',
            tutor: first(T, u).length > 0 ? 'yes' : 'no',
            minutesActive: span == null ? 'none' : bucketCount(span, [['0', 0.5], ['<5', 5], ['5-20', 20], ['20+', Infinity]]),
            sessions: bucketCount(sessions, [['0', 0], ['1', 1], ['2+', Infinity]]),
            brokeDownBeforeSignup: s.some((x) => x.t < c) ? 'yes' : 'no',
            // own = a sentence hardly anyone else has broken down; common = our examples, phrases and daily lines
            sentence: !s.length ? 'none' : s.some((x) => !x.row.common) ? 'own' : 'common',
            photo: s.some((x) => x.row.fromImage) ? 'yes' : 'no',
            language: !lang ? 'none' : ['ko', 'ja', 'zh'].includes(lang) ? lang : 'other',
            plan: u.onboarding?.state || 'none',
            morningEmail: u.onboarding?.morningEmail === true ? 'on' : 'off',
            signup: u.googleId ? 'google' : 'email',
            trialOrPaid: ((u.tier || 0) > 0 && !giftEndsAt(u)) || u.hasUsedFreeTrial === true ? 'yes' : 'no',
            source: sourceOf(u),
            landing: landingOf(u),
        };
    };
    const tableFor = (list) => {
        const out = { users: list.length, cameBack: 0, comebackDay: {}, comebackVia: {}, comebackSentence: {}, byFirstDay: {} };
        for (const u of list) {
            const back = comeback(u);
            if (back) {
                out.cameBack++;
                const day = back.day === 1 ? '1' : back.day <= 3 ? '2-3' : '4-7';
                out.comebackDay[day] = (out.comebackDay[day] || 0) + 1;
                out.comebackVia[back.via] = (out.comebackVia[back.via] || 0) + 1;
                if (back.sentence) out.comebackSentence[back.sentence] = (out.comebackSentence[back.sentence] || 0) + 1;
            }
            for (const [name, value] of Object.entries(features(u))) {
                const table = out.byFirstDay[name] || (out.byFirstDay[name] = {});
                const row = table[value] || (table[value] = { users: 0, cameBack: 0 });
                row.users++;
                if (back) row.cameBack++;
            }
        }
        return out;
    };
    const today = utcDay(now);
    const old = users.filter((u) => utcDay(u.dateCreated) < today);
    return {
        days: FIRST_DAY_WINDOW,
        all: tableFor(old),
        fullWeek: tableFor(old.filter((u) => utcDay(u.dateCreated) + 7 < today)),
    };
};
const buildFirstDay = async (db, now = new Date()) => {
    const since = new Date(now.getTime() - FIRST_DAY_WINDOW * DAY);
    const before = new Date(since.getTime() - DAY);
    const users = await db.collection('users').find(
        { dateCreated: { $gte: since } },
        { projection: { userId: 1, dateCreated: 1, onboarding: 1, attribution: 1, googleId: 1, tier: 1, giftPlus: 1, hasUsedFreeTrial: 1 } },
    ).toArray();
    const ids = users.map((u) => u.userId);
    if (ids.length === 0) return firstDayFrom({ users, sentences: [], words: [], reviews: [], compose: [], speak: [], tutor: [], now });
    const mine = { userId: { $in: ids } };
    const [sentences, words, reviews, compose, speak, tutor] = await Promise.all([
        db.collection('sentences').find({ ...mine, dateCreated: { $gte: before } }, { projection: { userId: 1, dateCreated: 1, originalLanguage: 1, fromImage: 1, text: 1 } }).toArray(),
        db.collection('words').find({ ...mine, dateSaved: { $gte: before } }, { projection: { userId: 1, dateSaved: 1 } }).toArray(),
        db.collection('flashcards').find({ ...mine, 'reviewHistory.0': { $exists: true } }, { projection: { userId: 1, 'reviewHistory.date': 1 } }).toArray(),
        db.collection('compose_attempts').find({ ...mine, createdAt: { $gte: before } }, { projection: { userId: 1, createdAt: 1 } }).toArray(),
        db.collection('speak_sessions').find({ ...mine, startedAt: { $gte: before } }, { projection: { userId: 1, startedAt: 1 } }).toArray(),
        db.collection('conversations').find({ ...mine, dateCreated: { $gte: before } }, { projection: { userId: 1, dateCreated: 1 } }).toArray(),
    ]);
    return firstDayFrom({ users, sentences: await withCommon(db, sentences), words, reviews, compose, speak, tutor, now });
};

// Refer a friend (utils/invites): links made, the card under a breakdown, the
// friends who joined, and the free months given. Counts only.
const buildInvites = async (db, now = new Date()) => {
    const users = db.collection('users');
    const [links, shared, cardRows, invites, friends, onGift] = await Promise.all([
        users.countDocuments({ inviteCode: { $exists: true } }),
        users.countDocuments({ 'inviteCard.sharedAt': { $exists: true } }),
        users.find({ 'inviteCard.seen': { $gte: 1 } }, { projection: { inviteCard: 1 } }).toArray(),
        db.collection('invites').find({}, { projection: { joinedAt: 1, status: 1, waiting: 1, reason: 1, reward: 1, inviterId: 1 } }).toArray(),
        users.find({ referredBy: { $exists: true } }, { projection: { userId: 1, hasUsedFreeTrial: 1, ...PAYING_PROJECTION } }).toArray(),
        users.find({ 'giftPlus.endsAt': { $gt: now } }, { projection: PAYING_PROJECTION }).toArray(),
    ]);
    const since = (days) => invites.filter((i) => new Date(i.joinedAt) >= new Date(now.getTime() - days * DAY)).length;
    const given = invites.filter((i) => i.status === 'given');
    const credits = given.filter((i) => i.reward?.kind === 'credit');
    return {
        enabled: invitesEnabled(),
        cardFor: cardAudience(),
        links,
        // Copied or shared their link at least once
        shared,
        card: {
            people: cardRows.length,
            shows: cardRows.reduce((n, u) => n + (u.inviteCard.seen || 0), 0),
            dismissed: cardRows.filter((u) => u.inviteCard.dismissedAt).length,
        },
        friends: {
            joined7d: since(7),
            joined30d: since(30),
            joined: invites.length,
            inviters: new Set(invites.map((i) => i.inviterId)).size,
            cardTrials: friends.filter((u) => u.hasUsedFreeTrial === true).length,
            onAPlan: friends.filter(isPaying).length,
            status: tally(invites.map((i) => i.status)),
        },
        rewards: {
            given: given.length,
            // Money off bills: invoices these cover show as $0 paid in revenue
            credits: credits.length,
            creditCents: credits.reduce((n, i) => n + (i.reward.cents || 0), 0),
            giftMonths: given.length - credits.length,
            onGiftNow: onGift.filter(giftEndsAt).length,
            waiting: tally(invites.filter((i) => i.status === 'earned').map((i) => i.waiting || 'next run')),
            sameCard: invites.filter((i) => i.reason === 'same_card').length,
        },
    };
};

const buildSnapshot = async (db, { tz = 'UTC', now = new Date() } = {}) => {
    const errors = [];
    const section = (name, promise) => promise.catch((error) => {
        console.error(`Metrics snapshot: ${name} failed:`, error.message);
        errors.push({ section: name, error: error.message });
        return null;
    });
    const traffic = (days) => (umamiConfigured()
        ? section(`traffic${days}d`, buildTraffic({ days, tz, now, pageLimit: 100, eventLimit: 100, referrerLimit: 100, withBots: true }))
        : Promise.resolve(null));

    // Installed app (PWA and Play Store): the last 30 days of install events.
    const appRows = () => db.collection('app_install_events').find(
        { at: { $gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) } },
        { projection: { event: 1, platform: 1, shell: 1, group: 1, userId: 1, visitorId: 1, at: 1 } },
    ).toArray();

    const [week, month, engagement, revenueWeek, revenueMonth, trafficWeek, trafficMonth, channels, autoTrials, usageDepth, payers, composeWeek, composeMonth, appInstallRows, lifetime] = await Promise.all([
        section('overview7d', buildOverview(db, { days: 7, tz })),
        section('overview30d', buildOverview(db, { days: 30, tz })),
        section('engagement', buildEngagement(db, { days: 30, tz })),
        section('revenue7d', buildRevenue(db, { days: 7 })),
        section('revenue30d', buildRevenue(db, { days: 30 })),
        traffic(7),
        traffic(30),
        section('channels', buildChannels(db, now)),
        section('autoTrials', buildAutoTrials(db, now)),
        section('usageDepth', buildUsageDepth(db, now)),
        section('payers', buildPayers(db, { now: now.getTime() })),
        section('compose7d', buildCompose(db, { days: 7, tz })),
        section('compose30d', buildCompose(db, { days: 30, tz })),
        section('app', appRows()),
        section('lifetime', buildLifetime(db)),
    ]);
    const printables = await section('printables', gumroadSales.buildPrintables(db, now));
    const workbookEmail = await section('workbookEmail', buildWorkbookEmail(db, now));
    const cardDays = umamiConfigured() ? await section('printablesCardDays', buildCardDays(now)) : null;
    const cardTotals = umamiConfigured() ? await section('printablesCardTotals', buildCardTotals(now)) : null;
    const signupDays = await section('signupDays', buildSignupDays(db, now));
    const emails = await section('emails', buildEmails(db, now));
    const onboarding = await section('onboarding', buildOnboarding(db, now));
    const firstDay = await section('firstDay', buildFirstDay(db, now));
    const invites = await section('invites', buildInvites(db, now));
    const checkouts = await section('checkouts', buildCheckouts(db, now));
    const aiWeek = await section('aiCosts7d', buildAiCosts(db, { days: 7, tz: SCORECARD_TZ, now }));
    const aiMonth = await section('aiCosts30d', buildAiCosts(db, { days: 30, tz: SCORECARD_TZ, now }));
    const appFrom = (days) => {
        const a = summarizeAppInstalls(appInstallRows, { now, days });
        return { installs: a.installs, card: a.card, appUse: a.appUse };
    };

    return {
        schema: SCHEMA_VERSION,
        generatedAt: now,
        tz,
        revenue: revenueWeek && revenueMonth ? revenueFrom(revenueWeek, revenueMonth) : null,
        users: week?.kpis.users || month?.kpis.users || null,
        periods: {
            '7d': week ? periodFrom(week) : null,
            '30d': month ? periodFrom(month) : null,
        },
        daily: month?.series || null,
        engagement: engagement ? {
            dau: engagement.active.day,
            wau: engagement.active.week,
            mau: engagement.active.month,
            avgDaily: engagement.active.avgDaily,
            features30d: engagement.features.list,
            anonAnalyses30d: engagement.features.anonAnalyses,
            retention: engagement.retention,
        } : null,
        traffic: umamiConfigured() ? {
            '7d': trafficWeek ? trafficFrom(trafficWeek) : null,
            '30d': trafficMonth ? trafficFrom(trafficMonth) : null,
        } : { available: false, reason: 'not_configured' },
        channels30d: channels,
        // Day-by-day sign-ups, card trials and new payers in New York time, and the last 7 days.
        scorecard: signupDays && revenueMonth?.available && payers?.available ? scorecardFrom({
            now,
            signupDays,
            trialStarts: (revenueMonth.events || []).filter((e) => e.type === 'trial').map((e) => ({ at: e.at })),
            recentPayers: payers.recentPayers || [],
        }) : null,
        autoTrials,
        usageDepth,
        payers,
        // Stripe Checkout pages opened and finished, by plan and button, and the unfinished-checkout email.
        checkouts,
        // Lifetime Plus buyers, and any whose old subscription still needs stopping by hand.
        lifetime,
        // Printable K-Drama set on Gumroad (sent by Gumroad Ping): sales, refunds,
        // money, where buyers came from, and the sale card's views and clicks.
        printables: printables ? printablesFrom(printables, trafficWeek, trafficMonth, { now, cardDays, cardTotals, email: workbookEmail }) : null,
        // Lifecycle emails: whether the hourly sender is on, and how many of each went out.
        emails,
        // First-run questions: answered/skipped, picks, morning email, came back on a later day.
        onboarding,
        // What new accounts (last 45 days) did on their sign-up day, split by whether they came back in week 1.
        firstDay,
        // Refer a friend: links, friends who joined, free months given.
        invites,
        // Compose (writing practice): use, the plan limits in force, and what happens at the limit.
        compose: {
            limits: composePlans(),
            '7d': composeWeek ? composeFrom(composeWeek) : null,
            '30d': composeMonth ? composeFrom(composeMonth) : null,
        },
        // Estimated cost of the site's own AI calls, by feature and day (lib/aiUsage.js).
        aiCosts: { '7d': aiWeek, '30d': aiMonth },
        // Hanbok as an installed app: installs, the install card, and sessions opened from the app.
        app: appInstallRows ? { '7d': appFrom(7), '30d': appFrom(30) } : null,
        errors,
    };
};


// GET /api/metrics/event?event=analyze_error&property=reason&from=ISO&to=ISO&bucketHours=1
// Same token as the snapshot. Answers one-off questions about a custom
// Umami event without anyone logging in to Umami.
const NAME = /^[a-z0-9_]{1,64}$/i;
const getEventBreakdown = async (req, res) => {
    if (!umamiConfigured()) return res.status(503).json({ success: false, error: 'Umami is not configured' });
    const { event, property } = req.query;
    const to = req.query.to ? new Date(req.query.to) : new Date();
    const from = req.query.from ? new Date(req.query.from) : new Date(to.getTime() - 7 * DAY);
    const bucketHours = req.query.bucketHours ? Number(req.query.bucketHours) : null;
    if (!NAME.test(event || '') || (property && !NAME.test(property))
        || Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from >= to
        || to.getTime() - from.getTime() > 90 * DAY
        || (bucketHours !== null && !(bucketHours >= 1 && bucketHours <= 24 * 30))) {
        return res.status(400).json({ success: false, error: 'Bad query' });
    }
    try {
        res.json({ success: true, ...(await buildEventBreakdown({ event, property, from, to, bucketHours })) });
    } catch (error) {
        console.error('Metrics event query failed:', error.message);
        res.status(502).json({ success: false, error: 'Could not reach Umami' });
    }
};

const snapshotCache = createTtlCache(10 * 60 * 1000);

const getSnapshot = async (req, res) => {
    try {
        const { value } = await snapshotCache.get('snapshot', () => buildSnapshot(getDb()), { fresh: req.query.fresh === '1' });
        res.json({ success: true, ...value });
    } catch (error) {
        console.error('Metrics snapshot failed:', error);
        res.status(500).json({ success: false, error: 'Snapshot failed' });
    }
};

// The workbook sale card funnel: card views and clicks (Umami events, counted
// per view, not per person) next to the Gumroad sales the card brought.
// The traffic event lists are only the top 100 names, so a rare event such as
// a card click is missing from them; cardTotals asks Umami for each event on
// its own, and the lists are only a fallback.
const CARD_EVENTS = { views: 'workbook_card_view', clicks: 'workbook_card_click', sampleClicks: 'workbook_sample_click' };
const eventCount = (traffic, name) => (traffic?.events || []).find((e) => e.label === name)?.value ?? null;
// Midnight in New York on the day of `date`, as a UTC instant (EST or EDT).
const nyMidnight = (date) => {
    const day = gumroadSales.nyDay(date);
    const edt = new Date(`${day}T04:00:00Z`);
    return gumroadSales.nyDay(edt) === day ? edt : new Date(`${day}T05:00:00Z`);
};
const CARD_DAYS = 7;
// Card views and clicks per New York day (one Umami call per day per event).
const buildCardDays = async (now) => {
    const from = nyMidnight(new Date(now.getTime() - (CARD_DAYS - 1) * DAY));
    const keys = Object.keys(CARD_EVENTS);
    const results = await Promise.all(keys.map((k) => buildEventBreakdown({ event: CARD_EVENTS[k], from, to: now, bucketHours: 24 })));
    return Object.fromEntries(keys.map((k, i) => [k, results[i].buckets]));
};
// Card views, clicks and sample clicks over the last 7 and 30 days.
const buildCardTotals = async (now) => {
    const windows = { '7d': 7, '30d': 30 };
    const keys = Object.keys(CARD_EVENTS);
    const out = {};
    await Promise.all(Object.entries(windows).map(async ([name, days]) => {
        const from = new Date(now.getTime() - days * DAY);
        const results = await Promise.all(keys.map((k) => buildEventBreakdown({ event: CARD_EVENTS[k], from, to: now })));
        out[name] = Object.fromEntries(keys.map((k, i) => [k, results[i].total]));
    }));
    return out;
};
// The last 7 New York days, oldest first: card views, clicks and paid sales.
const printablesDaysFrom = (printables, { now, cardDays }) => {
    const days = [];
    for (let i = CARD_DAYS - 1; i >= 0; i -= 1) days.push(gumroadSales.nyDay(now.getTime() - i * DAY));
    const countOn = (buckets, day) => {
        if (!buckets) return null;
        const b = buckets.find((x) => gumroadSales.nyDay(new Date(x.from).getTime() + 12 * 60 * 60 * 1000) === day);
        return b ? b.count : null;
    };
    return [...new Set(days)].map((day) => ({
        day,
        cardViews: countOn(cardDays?.views, day),
        cardClicks: countOn(cardDays?.clicks, day),
        sampleClicks: countOn(cardDays?.sampleClicks, day),
        sales: printables.byDay30d?.[day]?.sales || 0,
        grossCents: printables.byDay30d?.[day]?.grossCents || 0,
    }));
};

// The one workbook launch email: how many people got it, how many still wait
// (held = of those, too soon after a sale email), and whether it is sending now.
const buildWorkbookEmail = async (db, now = new Date(), env = process.env) => {
    const { enabled, sendingNow, from, until, waiting, held, sent } = await workbookEmailStatus({ db, env, now });
    return { enabled, sendingNow, from, until, sent, waiting, held };
};

const printablesFrom = (printables, trafficWeek, trafficMonth, { now = new Date(), cardDays = null, cardTotals = null, email = null } = {}) => {
    const funnel = (traffic, cardSales, totals) => {
        const views = totals ? totals.views : eventCount(traffic, CARD_EVENTS.views);
        const clicks = totals ? totals.clicks : eventCount(traffic, CARD_EVENTS.clicks);
        return {
            cardViews: views,
            cardClicks: clicks,
            // Free sample link under the strip's button (downloads = sampleDownloads).
            sampleClicks: totals ? totals.sampleClicks : eventCount(traffic, CARD_EVENTS.sampleClicks),
            cardSales,
            clickRate: views ? Math.round((clicks || 0) / views * 1000) / 10 : null,
            buyRate: clicks ? Math.round(cardSales / clicks * 1000) / 10 : null,
        };
    };
    return {
        ...printables,
        funnel: {
            '7d': funnel(trafficWeek, printables.cardSales['7d'], cardTotals?.['7d']),
            '30d': funnel(trafficMonth, printables.cardSales['30d'], cardTotals?.['30d']),
        },
        days: printablesDaysFrom(printables, { now, cardDays }),
        email,
    };
};

async function buildLifetime(db) {
    const [buyers, needsAttention] = await Promise.all([
        db.collection('users').countDocuments({ 'lifetime.purchasedAt': { $exists: true } }),
        lifetimeNeedsAttention(db),
    ]);
    return { buyers, needsAttention };
}

module.exports = { getSnapshot, getEventBreakdown, requireMetricsToken, buildSnapshot, scorecardFrom, seoFrom, revenueFrom, usageDepthFrom, trafficFrom, buildEmails, buildOnboarding, printablesFrom, nyMidnight, nextEmailFrom, day3EmailFrom, firstDayFrom, weekStartUtc, buildInvites, buildWorkbookEmail };
