// Morning line emails: at 8am in the learner's time zone, anyone who asked for
// it when they set up their plan (utils/onboarding, onboarding.morningEmail)
// gets today's lines from that plan, plus up to four saved words that are due
// for review. Most new accounts never come back after day one, and this is the
// reason to come back. OFF unless MORNING_EMAILS_ENABLED=true and
// EMAIL_ENABLED=true and an unsubscribe secret is set. At most one per learner
// per local day. It stops by itself 14 days after the plan was set unless the
// learner has studied in the last 7 days. Each email has a "Stop morning
// emails" link (handleMorningOff) next to the usual unsubscribe link.

const { isValidTimeZone } = require('../lib/progressSeries');
const { linesFor, planDay } = require('../utils/onboarding');
const {
    getUnsubscribeSecret, renderEmail, signUnsubscribeToken, verifyUnsubscribeToken, unsubscribePage,
} = require('./lifecycleEmails');

const SITE_URL = 'https://hanbokstudy.com';
const DAY_MS = 24 * 60 * 60 * 1000;
const SEND_HOUR = 8;
const FREE_DAYS = 14;       // days after the plan is set that it always sends
const ACTIVE_DAYS = 7;      // after that, only while they've studied this recently
const MAX_WORDS = 4;
const RUN_CAP = 200;
const SEND_DELAY_MS = 2000;
const RUN_INTERVAL_MS = 15 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 2 * 60 * 1000;

const isEnabled = (env = process.env) =>
    env.MORNING_EMAILS_ENABLED === 'true' &&
    env.EMAIL_ENABLED === 'true' &&
    !!getUnsubscribeSecret(env);

// ---------- pure helpers ----------

const localParts = (now, timeZone) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    }).formatToParts(now);
    const get = (type) => parts.find((p) => p.type === type).value;
    return { day: `${get('year')}-${get('month')}-${get('day')}`, hour: parseInt(get('hour'), 10) };
};

// Why this learner shouldn't get the morning email right now, or null if they can.
// recentlyActive: studied in the last ACTIVE_DAYS days.
const skipReason = (user, now = new Date(), recentlyActive = false) => {
    if (!user || !user.email || typeof user.email !== 'string') return 'no-email';
    if (!user.googleId && user.verified === false) return 'unverified';
    if (user.emailPrefs && user.emailPrefs.marketing === false) return 'unsubscribed';
    if (user.onboarding?.state !== 'done' || user.onboarding.morningEmail !== true) return 'not-asked';
    if (!isValidTimeZone(user.timeZone)) return 'no-time-zone';
    const { day, hour } = localParts(now, user.timeZone);
    if (hour !== SEND_HOUR) return 'not-morning';
    if (user.morningEmail && user.morningEmail.day === day) return 'already-sent';
    if (planDay(user, now) < 1) return 'plan-set-today';
    if (planDay(user, now) > FREE_DAYS && !recentlyActive) return 'gone-quiet';
    return null;
};

const stopUrl = (userId, secret) =>
    `${SITE_URL}/api/email/morning-off?u=${encodeURIComponent(userId)}&t=${signUnsubscribeToken(userId, secret)}`;

// ---------- DB layer ----------

const getDb = () => require('../database').getDb();

const USER_PROJECTION = {
    userId: 1, name: 1, email: 1, verified: 1, googleId: 1, emailPrefs: 1, timeZone: 1,
    onboarding: 1, morningEmail: 1, dateCreated: 1,
};

const recentlyActiveIds = async (db, userIds, now) => {
    if (userIds.length === 0) return new Set();
    const since = new Date(now.getTime() - ACTIVE_DAYS * DAY_MS);
    const lists = await Promise.all([
        db.collection('sentences').distinct('userId', { userId: { $in: userIds }, dateCreated: { $gte: since } }),
        db.collection('words').distinct('userId', { userId: { $in: userIds }, dateSaved: { $gte: since } }),
        db.collection('study_progress').distinct('userId', { userId: { $in: userIds }, date: { $gte: since } }),
    ]);
    return new Set(lists.flat());
};

const findCandidates = async (db, now = new Date()) => {
    const users = await db.collection('users').find({
        'onboarding.morningEmail': true,
        'onboarding.state': 'done',
        email: { $type: 'string' },
        timeZone: { $type: 'string' },
        'emailPrefs.marketing': { $ne: false },
    }).project(USER_PROJECTION).toArray();
    const active = await recentlyActiveIds(db, users.map((u) => u.userId), now);
    return users.filter((u) => !skipReason(u, now, active.has(u.userId)));
};

// Saved words that are due for review, oldest due first.
const dueWords = async (db, userId, lang, now) => {
    const filter = {
        userId, contentType: 'word', suspended: { $ne: true },
        nextReviewDate: { $lte: now }, ...(lang ? { tags: lang } : {}),
    };
    const cards = db.collection('flashcards');
    const [due, first] = await Promise.all([
        cards.countDocuments(filter),
        cards.find(filter).sort({ nextReviewDate: 1 }).limit(MAX_WORDS).project({ contentId: 1 }).toArray(),
    ]);
    if (first.length === 0) return { due: 0, words: [] };
    const rows = await db.collection('words').find({ userId, wordId: { $in: first.map((c) => c.contentId) } })
        .project({ wordId: 1, originalWord: 1, translatedWord: 1 }).toArray();
    const byId = new Map(rows.map((w) => [w.wordId, w]));
    const words = first.map((c) => byId.get(c.contentId)).filter(Boolean)
        .map((w) => ({ word: w.originalWord, meaning: w.translatedWord }));
    return { due, words };
};

const claimSend = async (db, user, now) => {
    const { day } = localParts(now, user.timeZone);
    const result = await db.collection('users').updateOne(
        { userId: user.userId, 'onboarding.morningEmail': true, 'emailPrefs.marketing': { $ne: false }, 'morningEmail.day': { $ne: day } },
        { $set: { morningEmail: { day, sentAt: now } } }
    );
    return result.modifiedCount === 1;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const runMorningEmails = async ({
    db = getDb(),
    now = new Date(),
    cap = RUN_CAP,
    delayMs = SEND_DELAY_MS,
    secret = getUnsubscribeSecret(),
    send,
} = {}) => {
    const summary = { sent: 0, failed: 0, skipped: 0 };
    const due = await findCandidates(db, now);
    if (due.length === 0) return summary;

    let sendMail = send;
    if (!sendMail) {
        const { createTransporter } = require('../utils/emailService');
        const transporter = createTransporter();
        await transporter.verify();
        sendMail = (mail) => transporter.sendMail({ from: `"Hanbok Study" <${process.env.EMAIL_USER}>`, ...mail });
    }

    for (const user of due.slice(0, cap)) {
        const today = linesFor(user, now);
        if (!today) { summary.skipped++; continue; }
        const [line, ...more] = today.lines;
        const previous = user.morningEmail;
        if (!(await claimSend(db, user, now))) { summary.skipped++; continue; }
        try {
            const review = await dueWords(db, user.userId, line.lang, now);
            const mail = renderEmail('morning', {
                name: user.name, userId: user.userId, secret,
                data: { line, more, ...review, stopUrl: stopUrl(user.userId, secret) },
            });
            await sendMail({ to: user.email, ...mail });
            summary.sent++;
            db.collection('users').updateOne({ userId: user.userId }, { $inc: { 'onboarding.morningSent': 1 } }).catch(() => {});
        } catch (error) {
            summary.failed++;
            console.error(`Morning email to user ${user.userId} failed:`, error.message);
            await db.collection('users').updateOne(
                { userId: user.userId },
                previous ? { $set: { morningEmail: previous } } : { $unset: { morningEmail: '' } }
            ).catch(() => {});
        }
        if (delayMs > 0) await sleep(delayMs);
    }
    return summary;
};

// GET /api/email/morning-off?u=&t= : turns off only the morning email.
const handleMorningOff = async (req, res) => {
    const userId = parseInt(req.query.u, 10);
    const secret = getUnsubscribeSecret();
    if (!Number.isInteger(userId) || !verifyUnsubscribeToken(userId, req.query.t, secret)) {
        return res.status(400).type('html').send(unsubscribePage('This link is not valid. Please email admin@hanbokstudy.com and we will stop the emails by hand.'));
    }
    try {
        await getDb().collection('users').updateOne(
            { userId, 'onboarding.state': 'done' },
            { $set: { 'onboarding.morningEmail': false } }
        );
        res.type('html').send(unsubscribePage("Done. No more morning emails. Your line for each day is still on your Home page."));
    } catch (error) {
        console.error('Morning email stop failed:', error);
        res.status(500).type('html').send(unsubscribePage('Something went wrong. Please try the link again in a minute.'));
    }
};

const startMorningEmailScheduler = () => {
    if (!isEnabled()) {
        if (process.env.MORNING_EMAILS_ENABLED === 'true') {
            console.warn('Morning emails: MORNING_EMAILS_ENABLED is set but EMAIL_ENABLED or the unsubscribe secret is missing; not starting.');
        }
        return null;
    }
    let running = false;
    const tick = async () => {
        if (running || !isEnabled()) return;
        running = true;
        try {
            const s = await runMorningEmails();
            if (s.sent || s.failed) console.log(`Morning emails: sent=${s.sent} failed=${s.failed} skipped=${s.skipped}`);
        } catch (error) {
            console.error('Morning email run failed:', error);
        } finally {
            running = false;
        }
    };
    const first = setTimeout(tick, FIRST_RUN_DELAY_MS);
    const interval = setInterval(tick, RUN_INTERVAL_MS);
    console.log('Morning emails: scheduler started');
    return { stop: () => { clearTimeout(first); clearInterval(interval); } };
};

module.exports = {
    SEND_HOUR,
    isEnabled,
    localParts,
    skipReason,
    stopUrl,
    findCandidates,
    dueWords,
    runMorningEmails,
    handleMorningOff,
    startMorningEmailScheduler,
};
