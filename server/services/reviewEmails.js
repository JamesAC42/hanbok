// Review reminder emails ("words you're about to forget"). Anyone who saved
// words gets an evening email (6 PM in their time zone) when saved words are
// due for review and they haven't reviewed that day. Most sign-ups save words
// and never review them (Dec 2026: 56 of 145 saved, 11 ever reviewed), while
// payers come back every week. On by default, like the lifecycle emails: it
// goes to everyone who hasn't unsubscribed, with its own "Stop review
// reminders" link (handleReviewOff) next to the usual unsubscribe link.
//
// It backs off when ignored. After a reminder with no review, the next one
// waits 2 days, then 4, then 7, and after 4 ignored in a row they stop until
// the learner reviews again. Learners who haven't saved a word or reviewed in
// 30 days are left alone, so old quiet accounts don't get a surprise email.
// At most one per learner per local day, and never on a day another Hanbok
// email (morning line, lifecycle) already went to them.
//
// OFF unless REVIEW_EMAILS_ENABLED=true, EMAIL_ENABLED=true and an
// unsubscribe secret is set. Each send is claimed on the user doc
// (reviewEmail = { day, sentAt, ignored }) before it goes out, and logged in
// email_log for the metrics snapshot.

const { isValidTimeZone } = require('../lib/progressSeries');
const {
    getUnsubscribeSecret, renderEmail, signUnsubscribeToken, verifyUnsubscribeToken, unsubscribePage,
} = require('./lifecycleEmails');

const SITE_URL = 'https://hanbokstudy.com';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const SEND_HOUR = 18;                   // local time
const DEFAULT_TIME_ZONE = 'America/New_York'; // most learners are in the US
const SAVED_AT_LEAST_HOURS = 20;        // a word saved today isn't "about to be forgotten"
const QUIET_HOURS = 20;                 // reviewed, or got another Hanbok email, this recently: skip
const ACTIVE_DAYS = 30;                 // saved or reviewed this recently, or no email
const WAIT_DAYS = [1, 2, 4, 7];         // by how many reminders in a row went unanswered
const MAX_IGNORED = WAIT_DAYS.length;   // then stop until they review again
const MAX_WORDS = 5;
const RUN_CAP = 200;
const SEND_DELAY_MS = 2000;
const RUN_INTERVAL_MS = 30 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 3 * 60 * 1000;

const isEnabled = (env = process.env) =>
    env.REVIEW_EMAILS_ENABLED === 'true' &&
    env.EMAIL_ENABLED === 'true' &&
    !!getUnsubscribeSecret(env);

// ---------- pure helpers ----------

const timeZoneOf = (user) => (isValidTimeZone(user?.timeZone) ? user.timeZone : DEFAULT_TIME_ZONE);

const localParts = (now, timeZone) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    }).formatToParts(now);
    const get = (type) => parts.find((p) => p.type === type).value;
    return { day: `${get('year')}-${get('month')}-${get('day')}`, hour: parseInt(get('hour'), 10) };
};

const within = (date, now, ms) => !!date && now.getTime() - new Date(date).getTime() < ms;

// Reminders in a row with no review after them (0 once they review again).
const ignoredCount = (user, lastReview) => {
    const last = user.reviewEmail;
    if (!last?.sentAt) return 0;
    if (lastReview && new Date(lastReview) > new Date(last.sentAt)) return 0;
    return last.ignored || 1;
};

// The latest other Hanbok email (morning line, streak reminder or any lifecycle email).
const lastOtherEmail = (user) => {
    const dates = [user.morningEmail?.sentAt, user.streakEmail?.sentAt, ...Object.values(user.lifecycleEmails || {})]
        .filter(Boolean).map((d) => new Date(d).getTime()).filter(Number.isFinite);
    return dates.length ? new Date(Math.max(...dates)) : null;
};

// Why this learner shouldn't get a review reminder right now, or null.
// facts: { due, oldestDue (when the oldest due card was made), lastSaved, lastReview }
const skipReason = (user, facts = {}, now = new Date()) => {
    if (!user || !user.email || typeof user.email !== 'string') return 'no-email';
    if (!user.googleId && user.verified === false) return 'unverified';
    if (user.emailPrefs?.marketing === false) return 'unsubscribed';
    if (user.emailPrefs?.reviewReminders === false) return 'stopped';
    const { due = 0, oldestDue = null, lastSaved = null, lastReview = null } = facts;
    if (due <= 0) return 'nothing-due';
    if (!oldestDue || within(oldestDue, now, SAVED_AT_LEAST_HOURS * HOUR_MS)) return 'saved-today';
    const lastActive = [lastSaved, lastReview].filter(Boolean).map((d) => new Date(d).getTime());
    if (lastActive.length === 0 || now.getTime() - Math.max(...lastActive) > ACTIVE_DAYS * DAY_MS) return 'gone-quiet';
    const { day, hour } = localParts(now, timeZoneOf(user));
    if (hour !== SEND_HOUR) return 'not-evening';
    if (within(lastReview, now, QUIET_HOURS * HOUR_MS)) return 'reviewed-today';
    if (user.reviewEmail?.day === day) return 'already-sent';
    if (within(lastOtherEmail(user), now, QUIET_HOURS * HOUR_MS)) return 'emailed-today';
    const ignored = ignoredCount(user, lastReview);
    if (ignored >= MAX_IGNORED) return 'ignored';
    // Measured in hours, a little under whole days, since each send is at the same local hour
    if (user.reviewEmail?.sentAt && within(user.reviewEmail.sentAt, now, WAIT_DAYS[ignored] * DAY_MS - 3 * HOUR_MS)) return 'waiting';
    return null;
};

const languageName = (lang) => ({
    ko: 'Korean', ja: 'Japanese', zh: 'Chinese', 'zh-TW': 'Chinese', es: 'Spanish', fr: 'French',
    de: 'German', it: 'Italian', ru: 'Russian', vi: 'Vietnamese', id: 'Indonesian', hi: 'Hindi',
    tr: 'Turkish', nl: 'Dutch', en: 'English',
}[lang] || null);

const stopUrl = (userId, secret) =>
    `${SITE_URL}/api/email/review-off?u=${encodeURIComponent(userId)}&t=${signUnsubscribeToken(userId, secret)}`;

// ---------- DB layer ----------

const getDb = () => require('../database').getDb();

const USER_PROJECTION = {
    userId: 1, name: 1, email: 1, verified: 1, googleId: 1, emailPrefs: 1, timeZone: 1,
    reviewEmail: 1, morningEmail: 1, streakEmail: 1, lifecycleEmails: 1,
};

const WORD_CARD = { contentType: 'word', suspended: { $ne: true } };

// Learners who saved a word or reviewed in the last ACTIVE_DAYS days, with what
// skipReason needs to know about each.
const findCandidates = async (db, now = new Date()) => {
    const since = new Date(now.getTime() - ACTIVE_DAYS * DAY_MS);
    const [savers, reviewers] = await Promise.all([
        db.collection('words').distinct('userId', { dateSaved: { $gte: since } }),
        db.collection('study_progress').distinct('userId', { lastUpdated: { $gte: since } }),
    ]);
    const ids = [...new Set([...savers, ...reviewers])].filter((id) => typeof id === 'number');
    if (ids.length === 0) return [];

    const [users, dueRows, savedRows, reviewRows] = await Promise.all([
        db.collection('users').find({
            userId: { $in: ids },
            email: { $type: 'string' },
            'emailPrefs.marketing': { $ne: false },
            'emailPrefs.reviewReminders': { $ne: false },
        }).project(USER_PROJECTION).toArray(),
        db.collection('flashcards').aggregate([
            { $match: { userId: { $in: ids }, ...WORD_CARD, nextReviewDate: { $lte: now } } },
            { $group: { _id: '$userId', due: { $sum: 1 }, oldestDue: { $min: '$dateCreated' } } },
        ]).toArray(),
        db.collection('words').aggregate([
            { $match: { userId: { $in: ids }, dateSaved: { $gte: since } } },
            { $group: { _id: '$userId', last: { $max: '$dateSaved' } } },
        ]).toArray(),
        db.collection('study_progress').aggregate([
            { $match: { userId: { $in: ids } } },
            { $group: { _id: '$userId', last: { $max: '$lastUpdated' } } },
        ]).toArray(),
    ]);
    const byId = (rows) => new Map(rows.map((r) => [r._id, r]));
    const due = byId(dueRows);
    const saved = byId(savedRows);
    const reviewed = byId(reviewRows);

    return users.map((user) => ({
        user,
        facts: {
            due: due.get(user.userId)?.due || 0,
            oldestDue: due.get(user.userId)?.oldestDue || null,
            lastSaved: saved.get(user.userId)?.last || null,
            lastReview: reviewed.get(user.userId)?.last || null,
        },
    })).filter(({ user, facts }) => !skipReason(user, facts, now));
};

// The language with the most due words, a few of them (oldest due first), and
// the deck to study them in.
const dueWords = async (db, userId, now) => {
    const cards = db.collection('flashcards');
    const filter = { userId, ...WORD_CARD, nextReviewDate: { $lte: now } };
    const byLang = await cards.aggregate([
        { $match: filter },
        { $group: { _id: { $arrayElemAt: ['$tags', 0] }, due: { $sum: 1 } } },
        { $sort: { due: -1 } },
    ]).toArray();
    if (byLang.length === 0) return null;
    const lang = byLang[0]._id || null;
    const langFilter = lang ? { ...filter, tags: lang } : filter;
    const first = await cards.find(langFilter).sort({ nextReviewDate: 1 }).limit(MAX_WORDS).project({ contentId: 1 }).toArray();
    const rows = await db.collection('words').find({ userId, wordId: { $in: first.map((c) => c.contentId) } })
        .project({ wordId: 1, originalWord: 1, sentenceId: 1 }).toArray();
    const byId = new Map(rows.map((w) => [w.wordId, w]));
    const found = first.map((c) => byId.get(c.contentId)).filter((w) => w && w.originalWord);
    if (found.length === 0) return null;
    // The email asks about the first one, with the sentence it was saved from
    const lead = found[0];
    const source = lead.sentenceId != null
        ? await db.collection('sentences').findOne({ sentenceId: lead.sentenceId }, { projection: { text: 1 } })
        : null;
    const deck = lang ? await db.collection('flashcard_decks').findOne({ userId, language: lang }, { projection: { deckId: 1 } }) : null;
    return {
        lang,
        due: byLang[0].due,
        words: found.map((w) => w.originalWord),
        first: { word: lead.originalWord, wordId: lead.wordId, sentence: source?.text || null },
        deckId: deck?.deckId ?? null,
    };
};

// Which copy went out (email_log.v), so the snapshot can compare versions.
// 1: "N words you're about to forget" list. 2 (Dec 26): one word as a question.
const REVIEW_COPY_VERSION = 2;

const claimSend = async (db, user, ignored, now) => {
    const { day } = localParts(now, timeZoneOf(user));
    const result = await db.collection('users').updateOne(
        {
            userId: user.userId,
            'emailPrefs.marketing': { $ne: false },
            'emailPrefs.reviewReminders': { $ne: false },
            'reviewEmail.day': { $ne: day },
        },
        { $set: { reviewEmail: { day, sentAt: now, ignored: ignored + 1 } } }
    );
    return result.modifiedCount === 1;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const runReviewEmails = async ({
    db = getDb(),
    now = new Date(),
    cap = RUN_CAP,
    delayMs = SEND_DELAY_MS,
    secret = getUnsubscribeSecret(),
    send,
} = {}) => {
    const summary = { sent: 0, failed: 0, skipped: 0 };
    const candidates = await findCandidates(db, now);
    if (candidates.length === 0) return summary;

    let sendMail = send;
    if (!sendMail) {
        const { createTransporter } = require('../utils/emailService');
        const transporter = createTransporter();
        await transporter.verify();
        sendMail = (mail) => transporter.sendMail({ from: `"Hanbok Study" <${process.env.EMAIL_USER}>`, ...mail });
    }

    for (const { user, facts } of candidates.slice(0, cap)) {
        const review = await dueWords(db, user.userId, now);
        if (!review) { summary.skipped++; continue; }
        const previous = user.reviewEmail;
        const ignored = ignoredCount(user, facts.lastReview);
        if (!(await claimSend(db, user, ignored, now))) { summary.skipped++; continue; }
        try {
            const mail = renderEmail('review', {
                name: user.name, userId: user.userId, secret,
                data: {
                    language: languageName(review.lang), due: review.due, words: review.words, first: review.first,
                    // The study page puts this word first (?word=)
                    path: review.deckId != null ? `/cards/${review.deckId}/study?word=${review.first.wordId}` : '/cards',
                    stopUrl: stopUrl(user.userId, secret),
                },
            });
            await sendMail({ to: user.email, ...mail });
            summary.sent++;
            db.collection('email_log').insertOne({
                type: 'review', userId: user.userId, sentAt: now, due: review.due, lang: review.lang, nth: ignored + 1, v: REVIEW_COPY_VERSION,
            }).catch(() => {});
        } catch (error) {
            summary.failed++;
            console.error(`Review email to user ${user.userId} failed:`, error.message);
            await db.collection('users').updateOne(
                { userId: user.userId },
                previous ? { $set: { reviewEmail: previous } } : { $unset: { reviewEmail: '' } }
            ).catch(() => {});
        }
        if (delayMs > 0) await sleep(delayMs);
    }
    return summary;
};

// GET /api/email/review-off?u=&t= : turns off only the review reminders.
const handleReviewOff = async (req, res) => {
    const userId = parseInt(req.query.u, 10);
    const secret = getUnsubscribeSecret();
    if (!Number.isInteger(userId) || !verifyUnsubscribeToken(userId, req.query.t, secret)) {
        return res.status(400).type('html').send(unsubscribePage('This link is not valid. Please email admin@hanbokstudy.com and we will stop the emails by hand.'));
    }
    try {
        await getDb().collection('users').updateOne(
            { userId },
            { $set: { 'emailPrefs.reviewReminders': false, 'emailPrefs.updatedAt': new Date() } }
        );
        res.type('html').send(unsubscribePage('Done. No more review reminders. Your words are still in Review whenever you want them.'));
    } catch (error) {
        console.error('Review reminder stop failed:', error);
        res.status(500).type('html').send(unsubscribePage('Something went wrong. Please try the link again in a minute.'));
    }
};

const startReviewEmailScheduler = () => {
    if (!isEnabled()) {
        if (process.env.REVIEW_EMAILS_ENABLED === 'true') {
            console.warn('Review emails: REVIEW_EMAILS_ENABLED is set but EMAIL_ENABLED or the unsubscribe secret is missing; not starting.');
        }
        return null;
    }
    let running = false;
    const tick = async () => {
        if (running || !isEnabled()) return;
        running = true;
        try {
            const s = await runReviewEmails();
            console.log(`Review emails: sent=${s.sent} failed=${s.failed} skipped=${s.skipped}`);
        } catch (error) {
            console.error('Review email run failed:', error);
        } finally {
            running = false;
        }
    };
    const first = setTimeout(tick, FIRST_RUN_DELAY_MS);
    const interval = setInterval(tick, RUN_INTERVAL_MS);
    console.log('Review emails: scheduler started (every 30 minutes, sends at 6 PM local)');
    return { stop: () => { clearTimeout(first); clearInterval(interval); } };
};

module.exports = {
    SEND_HOUR,
    WAIT_DAYS,
    MAX_IGNORED,
    isEnabled,
    localParts,
    ignoredCount,
    skipReason,
    languageName,
    stopUrl,
    findCandidates,
    dueWords,
    runReviewEmails,
    handleReviewOff,
    startReviewEmailScheduler,
};
