// One-time email from James to every account: Hanbok installs as an app now,
// photos of text can be analyzed, and one question (what would make it worth
// paying for / what should be better). Replies go to the sending mailbox.
//
// OFF unless FOUNDER_EMAIL_ENABLED=true, EMAIL_ENABLED=true and an unsubscribe
// secret is set. Each account gets it at most once (claimed on
// lifecycleEmails.founder). Paying accounts get the thank-you version
// (founderPaid), free accounts get founderFree, which mentions the 7-day card
// trial only to accounts that can still start it. Sends a small batch each
// hour, paying accounts first, then newest accounts first, so a big list goes
// out over a few days and stays under the mailbox's sending limit. Turn the
// flag off again to stop it partway. Uses the lifecycle emails' template,
// unsubscribe link and marketing opt-out.

const { getUnsubscribeSecret, renderEmail } = require('./lifecycleEmails');
const { isTrialEligible } = require('../utils/plusTrial');
const { giftEndsAt } = require('../utils/giftPlus');

const TYPE = 'founder';
const DEFAULT_BATCH = 40;
const MAX_BATCH = 200;
const SEND_DELAY_MS = 3000;
const RUN_INTERVAL_MS = 60 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 5 * 60 * 1000;
const FROM_NAME = 'James from Hanbok';

const isEnabled = (env = process.env) =>
    env.FOUNDER_EMAIL_ENABLED === 'true' &&
    env.EMAIL_ENABLED === 'true' &&
    !!getUnsubscribeSecret(env);

// Emails per hourly run (FOUNDER_EMAIL_BATCH, default 40, at most 200)
const batchSize = (env = process.env) => {
    const n = parseInt(env.FOUNDER_EMAIL_BATCH, 10);
    if (Number.isNaN(n) || n <= 0) return DEFAULT_BATCH;
    return Math.min(n, MAX_BATCH);
};

// ---------- rules (pure) ----------

const skipReason = (user) => {
    if (!user || !user.email || typeof user.email !== 'string') return 'no-email';
    if (!user.googleId && user.verified === false) return 'unverified';
    if (user.emailPrefs && user.emailPrefs.marketing === false) return 'unsubscribed';
    if (user.lifecycleEmails && user.lifecycleEmails[TYPE]) return 'already-sent';
    return null;
};

// Which version and what goes in it
const emailFor = (user) => {
    // A free month from an invite isn't a plan they pay for.
    if ((user.tier || 0) > 0 && !giftEndsAt(user)) {
        return { type: 'founderPaid', data: { plan: user.tier >= 2 ? 'Plus' : 'Basic' } };
    }
    return { type: 'founderFree', data: { trialEligible: isTrialEligible(user) } };
};

// ---------- DB layer ----------

const getDb = () => require('../database').getDb();

const USER_PROJECTION = {
    userId: 1, name: 1, email: 1, verified: 1, googleId: 1, tier: 1, emailPrefs: 1,
    autoTrial: 1, giftPlus: 1, hasUsedFreeTrial: 1, dateCreated: 1, lifecycleEmails: 1,
    'subscription.stripeSubscriptionId': 1,
};

const candidateFilter = () => ({
    email: { $type: 'string' },
    'emailPrefs.marketing': { $ne: false },
    [`lifecycleEmails.${TYPE}`]: { $exists: false },
});

const findCandidates = async (db, limit = MAX_BATCH) => {
    const users = db.collection('users');
    const pick = async (extra, n) => (await users
        .find({ ...candidateFilter(), ...extra })
        .project(USER_PROJECTION)
        .sort({ dateCreated: -1 })
        .limit(n * 2)
        .toArray()).filter((u) => !skipReason(u));
    const paid = (await pick({ tier: { $gt: 0 } }, limit)).slice(0, limit);
    if (paid.length >= limit) return paid;
    const free = await pick({ tier: { $not: { $gt: 0 } } }, limit - paid.length);
    return [...paid, ...free].slice(0, limit);
};

const countCandidates = (db) => db.collection('users').countDocuments(candidateFilter());

const claimSend = async (db, userId, now) => {
    const result = await db.collection('users').updateOne(
        { userId, ...candidateFilter() },
        { $set: { [`lifecycleEmails.${TYPE}`]: now } }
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

const runFounderEmails = async ({
    db = getDb(),
    now = new Date(),
    cap = batchSize(),
    delayMs = SEND_DELAY_MS,
    secret = getUnsubscribeSecret(),
    send,
} = {}) => {
    const summary = { paid: 0, free: 0, failed: 0, skipped: 0 };
    const due = await findCandidates(db, cap);
    if (due.length === 0) return summary;

    const sendMail = send || await makeSender();

    for (const user of due) {
        if (!(await claimSend(db, user.userId, now))) { summary.skipped++; continue; }
        try {
            const { type, data } = emailFor(user);
            const mail = renderEmail(type, { name: user.name, userId: user.userId, secret, data });
            await sendMail({ to: user.email, ...mail });
            summary[type === 'founderPaid' ? 'paid' : 'free']++;
        } catch (error) {
            summary.failed++;
            console.error(`Founder email to user ${user.userId} failed:`, error.message);
            await db.collection('users').updateOne(
                { userId: user.userId },
                { $unset: { [`lifecycleEmails.${TYPE}`]: '' } }
            ).catch(() => {});
        }
        if (delayMs > 0) await sleep(delayMs);
    }
    return summary;
};

// Admin: send every version to one address (the admin's own) to read it in a
// real inbox. Doesn't mark anything as sent. Works with the flag off.
const sendFounderTest = async ({ to, userId = 0, secret = getUnsubscribeSecret(), send } = {}) => {
    if (process.env.EMAIL_ENABLED !== 'true') throw new Error('EMAIL_ENABLED is not true');
    if (!secret) throw new Error('No unsubscribe secret configured');
    const sendMail = send || await makeSender();
    const versions = [
        ['founderFree', { trialEligible: true }],
        ['founderFree', { trialEligible: false }],
        ['founderPaid', { plan: 'Plus' }],
    ];
    for (const [type, data] of versions) {
        const mail = renderEmail(type, { name: 'James', userId, secret, data });
        await sendMail({ to, ...mail, subject: `[test] ${mail.subject}` });
    }
    return { sent: versions.length };
};

// For the admin: how many are left and how many already got it.
const founderStatus = async ({ db = getDb() } = {}) => {
    const [waiting, sent] = await Promise.all([
        countCandidates(db),
        db.collection('users').countDocuments({ [`lifecycleEmails.${TYPE}`]: { $exists: true } }),
    ]);
    return { enabled: isEnabled(), batchPerHour: batchSize(), waiting, sent };
};

const startFounderEmailScheduler = () => {
    if (process.env.FOUNDER_EMAIL_ENABLED !== 'true') return null;
    if (!isEnabled()) {
        console.warn('Founder email: FOUNDER_EMAIL_ENABLED is set but EMAIL_ENABLED or the unsubscribe secret is missing; not starting.');
        return null;
    }
    let running = false;
    const tick = async () => {
        if (running || !isEnabled()) return;
        running = true;
        try {
            const s = await runFounderEmails();
            // Logged every run so `docker compose logs` shows progress
            const waiting = await countCandidates(getDb()).catch(() => '?');
            console.log(`Founder email: paid=${s.paid} free=${s.free} failed=${s.failed} skipped=${s.skipped} waiting=${waiting}`);
        } catch (error) {
            console.error('Founder email run failed:', error);
        } finally {
            running = false;
        }
    };
    const first = setTimeout(tick, FIRST_RUN_DELAY_MS);
    const interval = setInterval(tick, RUN_INTERVAL_MS);
    console.log(`Founder email: scheduler started (${batchSize()} an hour)`);
    return { stop: () => { clearTimeout(first); clearInterval(interval); } };
};

module.exports = {
    TYPE,
    isEnabled,
    batchSize,
    skipReason,
    emailFor,
    candidateFilter,
    findCandidates,
    runFounderEmails,
    sendFounderTest,
    founderStatus,
    startFounderEmailScheduler,
};
