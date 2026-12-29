// One email, from James, about the printable K-Drama Korean workbook set
// (Gumroad) while its $9 launch price runs. Goes to accounts that study Korean
// (any Korean sentence, or no sentences yet), most recently active first.
//
// OFF unless WORKBOOK_EMAIL_ENABLED=true, EMAIL_ENABLED=true, an unsubscribe
// secret and WORKBOOK_URL (the Gumroad link, shared with the site's sale card)
// are set. It only sends between WORKBOOK_EMAIL_FROM and WORKBOOK_EMAIL_UNTIL,
// and never after WORKBOOK_SALE_END, so nobody is told about a price that has
// already ended. Each account gets it once (lifecycleEmails.workbook_launch).
// Anyone who got the Lifetime sale's last-day email waits SALE_GAP_MS first, so
// nobody gets two sale emails a day apart. When WORKBOOK_SAMPLE_URL is set, the
// email also links the free sample.
// WORKBOOK_EMAIL_BATCH an hour (default 40). Skips marketing opt-outs and
// unverified email sign-ups, like the other lifecycle emails.

const { getUnsubscribeSecret, renderEmail } = require('./lifecycleEmails');

const KEY = 'workbook_launch';
const DEFAULT_BATCH = 40;
const MAX_BATCH = 200;
const SEND_DELAY_MS = 3000;
const RUN_INTERVAL_MS = 60 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 5 * 60 * 1000;
const FROM_NAME = 'James from Hanbok';
const SALE_GAP_MS = 48 * 60 * 60 * 1000;

// The launch plan James approved: start the morning after the Lifetime New Year
// sale ends (Jan 3, 9 AM Eastern), stop with half a day of the $9 price left.
const DEFAULT_FROM = '2027-01-03T14:00:00Z';
const DEFAULT_UNTIL = '2027-01-05T17:00:00Z';
const DEFAULT_SALE_END = '2027-01-06T04:59:59Z';

const PRICES = { launch: '$9', after: '$19', separately: '$42' };

const parseDate = (value, fallback) => {
    const d = new Date((value || '').trim() || fallback);
    return Number.isNaN(d.getTime()) ? new Date(fallback) : d;
};

const config = (env = process.env) => ({
    url: (env.WORKBOOK_URL || '').trim(),
    sample: (env.WORKBOOK_SAMPLE_URL || '').trim(),
    from: parseDate(env.WORKBOOK_EMAIL_FROM, DEFAULT_FROM),
    until: parseDate(env.WORKBOOK_EMAIL_UNTIL, DEFAULT_UNTIL),
    saleEnd: parseDate(env.WORKBOOK_SALE_END, DEFAULT_SALE_END),
});

const isEnabled = (env = process.env) =>
    env.WORKBOOK_EMAIL_ENABLED === 'true' &&
    env.EMAIL_ENABLED === 'true' &&
    !!getUnsubscribeSecret(env) &&
    /^https:\/\//.test(config(env).url);

const batchSize = (env = process.env) => {
    const n = parseInt(env.WORKBOOK_EMAIL_BATCH, 10);
    if (Number.isNaN(n) || n <= 0) return DEFAULT_BATCH;
    return Math.min(n, MAX_BATCH);
};

// Sending window: inside FROM..UNTIL and before the launch price ends.
const inWindow = (now, cfg) => now >= cfg.from && now < cfg.until && now < cfg.saleEnd;

// "January 5": the last day of the launch price, in US Eastern time.
const endLabel = (saleEnd) => new Date(saleEnd.getTime() - 1000)
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'America/New_York' });

const emailData = (cfg) => ({
    url: cfg.url,
    sample: /^https:\/\//.test(cfg.sample) ? cfg.sample : null,
    ends: endLabel(cfg.saleEnd),
    ...PRICES,
});

// ---------- rules (pure) ----------

// langs: the languages of the user's analyzed sentences (Set or array).
const studiesKorean = (langs) => {
    const list = [...(langs || [])];
    return list.length === 0 || list.includes('ko');
};

// Got a Lifetime last-day email (lifecycleEmails.saleLast_<couponId>, see
// saleLastDayEmail.js) less than SALE_GAP_MS ago.
const hadSaleEmail = (user, now) => Object.entries(user.lifecycleEmails || {})
    .some(([key, at]) => key.startsWith('saleLast_') && now - new Date(at) < SALE_GAP_MS);

const skipReason = (user, langs, now = new Date()) => {
    if (!user || !user.email || typeof user.email !== 'string') return 'no-email';
    if (!user.googleId && user.verified === false) return 'unverified';
    if (user.emailPrefs && user.emailPrefs.marketing === false) return 'unsubscribed';
    if (user.lifecycleEmails && user.lifecycleEmails[KEY]) return 'already-sent';
    if (!studiesKorean(langs)) return 'not-korean';
    if (hadSaleEmail(user, now)) return 'recent-sale-email';
    return null;
};

// Most recently active first (last analyzed sentence), then accounts with no
// sentences, newest first.
const byRecentActivity = (a, b) => {
    const at = a.lastSentence ? new Date(a.lastSentence).getTime() : 0;
    const bt = b.lastSentence ? new Date(b.lastSentence).getTime() : 0;
    if (at !== bt) return bt - at;
    return new Date(b.user.dateCreated || 0).getTime() - new Date(a.user.dateCreated || 0).getTime();
};

// ---------- DB layer ----------

const getDb = () => require('../database').getDb();

const USER_PROJECTION = {
    userId: 1, name: 1, email: 1, verified: 1, googleId: 1, emailPrefs: 1,
    dateCreated: 1, lifecycleEmails: 1,
};

const candidateFilter = () => ({
    email: { $type: 'string' },
    'emailPrefs.marketing': { $ne: false },
    [`lifecycleEmails.${KEY}`]: { $exists: false },
});

// userId -> { langs: Set, last: Date } for everyone who analyzed a sentence.
const sentenceActivity = async (db) => {
    const rows = await db.collection('sentences').aggregate([
        { $group: { _id: '$userId', langs: { $addToSet: '$originalLanguage' }, last: { $max: '$dateCreated' } } },
    ]).toArray();
    return new Map(rows.map((r) => [r._id, { langs: new Set(r.langs), last: r.last }]));
};

const findCandidates = async (db, limit = MAX_BATCH, now = new Date()) => {
    const [users, activity] = await Promise.all([
        db.collection('users').find(candidateFilter()).project(USER_PROJECTION).toArray(),
        sentenceActivity(db),
    ]);
    return users
        .map((user) => ({ user, langs: activity.get(user.userId)?.langs, lastSentence: activity.get(user.userId)?.last }))
        .filter((c) => !skipReason(c.user, c.langs, now))
        .sort(byRecentActivity)
        .slice(0, limit)
        .map((c) => c.user);
};

const claimSend = async (db, userId, now) => {
    const result = await db.collection('users').updateOne(
        { userId, ...candidateFilter() },
        { $set: { [`lifecycleEmails.${KEY}`]: now } }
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

const runWorkbookEmails = async ({
    db = getDb(),
    now = new Date(),
    env = process.env,
    cap = batchSize(env),
    delayMs = SEND_DELAY_MS,
    secret = getUnsubscribeSecret(env),
    send,
} = {}) => {
    const summary = { sent: 0, failed: 0, skipped: 0, window: false };
    const cfg = config(env);
    if (!cfg.url || !inWindow(now, cfg)) return summary;
    summary.window = true;
    const due = await findCandidates(db, cap, now);
    if (due.length === 0) return summary;

    const sendMail = send || await makeSender();
    const data = emailData(cfg);

    // A batch takes about two minutes, and UNTIL leaves half a day before the
    // price ends, so checking the window once per batch is enough.
    for (const user of due) {
        if (!(await claimSend(db, user.userId, now))) { summary.skipped++; continue; }
        try {
            const mail = renderEmail('workbookSale', { name: user.name, userId: user.userId, secret, data });
            await sendMail({ to: user.email, ...mail });
            summary.sent++;
        } catch (error) {
            summary.failed++;
            console.error(`Workbook email to user ${user.userId} failed:`, error.message);
            await db.collection('users').updateOne(
                { userId: user.userId },
                { $unset: { [`lifecycleEmails.${KEY}`]: '' } }
            ).catch(() => {});
        }
        if (delayMs > 0) await sleep(delayMs);
    }
    return summary;
};

// For tests and previews before WORKBOOK_URL is set.
const SAMPLE_WORKBOOK = {
    url: 'https://hanbokmaster.gumroad.com/l/kdrama-korean-set',
    sample: 'https://hanbokmaster.gumroad.com/l/kdrama-korean-sample',
    ends: 'January 5',
    ...PRICES,
};

// Admin: send the email to one address (the admin's own). Marks nothing as sent.
const sendWorkbookTest = async ({ to, userId = 0, env = process.env, secret = getUnsubscribeSecret(env), send } = {}) => {
    if (env.EMAIL_ENABLED !== 'true') throw new Error('EMAIL_ENABLED is not true');
    if (!secret) throw new Error('No unsubscribe secret configured');
    const cfg = config(env);
    const data = cfg.url ? emailData(cfg) : SAMPLE_WORKBOOK;
    const sendMail = send || await makeSender();
    const mail = renderEmail('workbookSale', { name: 'James', userId, secret, data });
    await sendMail({ to, ...mail, subject: `[test] ${mail.subject}` });
    return { sent: 1, sample: !cfg.url };
};

const workbookEmailStatus = async ({ db = getDb(), env = process.env, now = new Date() } = {}) => {
    const cfg = config(env);
    const [candidates, sent] = await Promise.all([
        // As if the gap had passed, so people still inside it are counted too.
        findCandidates(db, Number.MAX_SAFE_INTEGER, new Date(now.getTime() + SALE_GAP_MS)),
        db.collection('users').countDocuments({ [`lifecycleEmails.${KEY}`]: { $exists: true } }),
    ]);
    return {
        enabled: isEnabled(env),
        url: cfg.url || null,
        from: cfg.from.toISOString(),
        until: cfg.until.toISOString(),
        saleEnd: cfg.saleEnd.toISOString(),
        sendingNow: isEnabled(env) && inWindow(now, cfg),
        batchPerHour: batchSize(env),
        waiting: candidates.length,
        // of those, still inside the gap after a last-day sale email
        held: candidates.filter((user) => hadSaleEmail(user, now)).length,
        sent,
    };
};

const startWorkbookEmailScheduler = () => {
    if (process.env.WORKBOOK_EMAIL_ENABLED !== 'true') return null;
    if (!isEnabled()) {
        console.warn('Workbook email: WORKBOOK_EMAIL_ENABLED is set but EMAIL_ENABLED, the unsubscribe secret or WORKBOOK_URL is missing; not starting.');
        return null;
    }
    let running = false;
    const tick = async () => {
        if (running || !isEnabled()) return;
        running = true;
        try {
            const s = await runWorkbookEmails();
            if (s.window) console.log(`Workbook email: sent=${s.sent} failed=${s.failed} skipped=${s.skipped}`);
        } catch (error) {
            console.error('Workbook email run failed:', error);
        } finally {
            running = false;
        }
    };
    const first = setTimeout(tick, FIRST_RUN_DELAY_MS);
    const interval = setInterval(tick, RUN_INTERVAL_MS);
    const cfg = config();
    console.log(`Workbook email: scheduler started (${batchSize()} an hour, ${cfg.from.toISOString()} to ${cfg.until.toISOString()})`);
    return { stop: () => { clearTimeout(first); clearInterval(interval); } };
};

module.exports = {
    KEY,
    SAMPLE_WORKBOOK,
    config,
    isEnabled,
    batchSize,
    inWindow,
    endLabel,
    emailData,
    studiesKorean,
    skipReason,
    byRecentActivity,
    findCandidates,
    runWorkbookEmails,
    sendWorkbookTest,
    workbookEmailStatus,
    startWorkbookEmailScheduler,
};
