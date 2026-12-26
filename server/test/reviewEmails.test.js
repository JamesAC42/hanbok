const test = require('node:test');
const assert = require('node:assert');

// The snapshot test below loads the database module, which needs a database name
process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';

const {
    skipReason, ignoredCount, runReviewEmails, localParts, WAIT_DAYS, MAX_IGNORED,
} = require('../services/reviewEmails');
const { renderEmail } = require('../services/lifecycleEmails');

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// 6:30pm in New York on Dec 22
const EVENING = new Date('2026-12-22T23:30:00Z');
const ago = (ms, from = EVENING) => new Date(from.getTime() - ms);

const learner = (extra = {}) => ({ userId: 1, name: 'Ana Kim', email: 'ana@example.com', googleId: 'g', timeZone: 'America/New_York', ...extra });
const facts = (extra = {}) => ({ due: 3, oldestDue: ago(2 * DAY), lastSaved: ago(2 * DAY), lastReview: null, ...extra });

test('who gets a review reminder, and why not', () => {
    assert.strictEqual(skipReason(learner(), facts(), EVENING), null);
    assert.strictEqual(skipReason(learner({ email: null }), facts(), EVENING), 'no-email');
    assert.strictEqual(skipReason(learner({ googleId: undefined, verified: false }), facts(), EVENING), 'unverified');
    assert.strictEqual(skipReason(learner({ emailPrefs: { marketing: false } }), facts(), EVENING), 'unsubscribed');
    assert.strictEqual(skipReason(learner({ emailPrefs: { reviewReminders: false } }), facts(), EVENING), 'stopped');
    assert.strictEqual(skipReason(learner(), facts({ due: 0 }), EVENING), 'nothing-due');
    // Saved the words a few hours ago: not "about to forget" yet
    assert.strictEqual(skipReason(learner(), facts({ oldestDue: ago(5 * HOUR) }), EVENING), 'saved-today');
    // Nothing saved or reviewed for a month: an old quiet account
    assert.strictEqual(skipReason(learner(), facts({ oldestDue: ago(90 * DAY), lastSaved: ago(31 * DAY) }), EVENING), 'gone-quiet');
    assert.strictEqual(skipReason(learner(), facts({ oldestDue: ago(90 * DAY), lastSaved: ago(80 * DAY), lastReview: ago(10 * DAY) }), EVENING), null);
    // Only at 6pm local
    assert.strictEqual(skipReason(learner(), facts(), ago(2 * HOUR)), 'not-evening');
    assert.strictEqual(skipReason(learner({ timeZone: 'Asia/Seoul' }), facts(), EVENING), 'not-evening');
    assert.strictEqual(skipReason(learner({ timeZone: 'Asia/Seoul' }), facts(), new Date('2026-12-22T09:10:00Z')), null);
    // No time zone saved yet: New York time
    assert.strictEqual(skipReason(learner({ timeZone: undefined }), facts(), EVENING), null);
    assert.strictEqual(skipReason(learner(), facts({ lastReview: ago(3 * HOUR) }), EVENING), 'reviewed-today');
    assert.strictEqual(skipReason(learner({ reviewEmail: { day: '2026-12-22', sentAt: ago(10 * 60 * 1000), ignored: 1 } }), facts(), EVENING), 'already-sent');
    // Another Hanbok email today (the morning line, a lifecycle email)
    assert.strictEqual(skipReason(learner({ morningEmail: { day: '2026-12-22', sentAt: ago(10 * HOUR) } }), facts(), EVENING), 'emailed-today');
    assert.strictEqual(skipReason(learner({ lifecycleEmails: { next: ago(4 * HOUR) } }), facts(), EVENING), 'emailed-today');
    assert.strictEqual(skipReason(learner({ lifecycleEmails: { next: ago(30 * HOUR) } }), facts(), EVENING), null);
});

test('ignored reminders space out, stop after four, and start again after a review', () => {
    // Day by day at 6:30pm New York, never reviewing
    let user = learner();
    const sentOn = [];
    for (let day = 0; day < 30; day++) {
        const now = new Date(EVENING.getTime() + day * DAY);
        const f = facts({ oldestDue: ago(2 * DAY, now), lastSaved: ago(2 * DAY, now) });
        if (skipReason(user, f, now)) continue;
        const ignored = ignoredCount(user, null);
        user = { ...user, reviewEmail: { day: localParts(now, user.timeZone).day, sentAt: now, ignored: ignored + 1 } };
        sentOn.push(day);
    }
    // First right away, then 2, 4 and 7 days apart, then nothing
    assert.deepStrictEqual(sentOn, [0, 2, 6, 13]);
    assert.deepStrictEqual(WAIT_DAYS, [1, 2, 4, 7]);
    assert.strictEqual(MAX_IGNORED, 4);
    const later = new Date(EVENING.getTime() + 40 * DAY);
    assert.strictEqual(skipReason(user, facts({ lastSaved: later, oldestDue: ago(DAY, later) }), later), 'ignored');

    // They review: the count resets and the next one can go the next evening
    const reviewedAt = new Date(later.getTime() - 26 * HOUR);
    assert.strictEqual(ignoredCount(user, reviewedAt), 0);
    assert.strictEqual(skipReason(user, facts({ lastSaved: later, oldestDue: ago(DAY, later), lastReview: reviewedAt }), later), null);
});

test('v2: asks about one word, with the sentence it came from, and no meanings', () => {
    const mail = renderEmail('review', {
        name: 'Ana Kim', userId: 7, secret: 's',
        data: {
            language: 'Korean', due: 8, words: ['밤', '잠', '오늘', '보다', '자다'],
            first: { word: '밤', wordId: 10, sentence: '밤에 잠이 안 와요.' },
            path: '/cards/12/study?word=10', stopUrl: 'https://hanbokstudy.com/api/email/review-off?u=7&t=abc',
        },
    });
    assert.strictEqual(mail.subject, 'Do you still remember 밤?');
    assert.match(mail.text, /^Hi Ana,/);
    assert.match(mail.text, /You saved 밤 on Hanbok, from this sentence:\n\n밤에 잠이 안 와요\./);
    assert.match(mail.text, /7 more words are due after it/);
    assert.match(mail.text, /Check my answer: https:\/\/hanbokstudy\.com\/cards\/12\/study\?word=10&utm_source=email&utm_medium=lifecycle&utm_campaign=review/);
    assert.match(mail.html, /<a href="https:\/\/hanbokstudy\.com\/cards\/12\/study\?word=10&amp;utm_source=email[^"]*"[^>]*>Check my answer<\/a>/);
    assert.match(mail.text, /Stop review reminders: https:\/\/hanbokstudy\.com\/api\/email\/review-off\?u=7&t=abc/);
    assert.match(mail.html, /Stop review reminders<\/a> or <a [^>]*>unsubscribe from all/);
    assert.ok(mail.headers['List-Unsubscribe'].includes('/api/email/unsubscribe?u=7'));
    assert.doesNotMatch(mail.text, /night|sleep/);

    // No saved-from sentence, one word due
    const one = renderEmail('review', { name: '', userId: 7, secret: 's', data: { language: 'Japanese', due: 1, words: ['夜'] } });
    assert.strictEqual(one.subject, 'Do you still remember 夜?');
    assert.match(one.text, /You saved the Japanese word 夜 on Hanbok\./);
    assert.match(one.text, /It takes a few seconds\./);
    assert.match(one.text, /^Hi there,/);
    assert.match(one.text, /\/cards\?utm_source=email/);
});

// A small in-memory stand-in for the parts of MongoDB the run uses
const fakeDb = (data) => {
    const get = (doc, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), doc);
    const matches = (doc, filter) => Object.entries(filter).every(([key, cond]) => {
        const v = get(doc, key);
        if (cond && typeof cond === 'object' && !(cond instanceof Date) && !Array.isArray(cond)) {
            return Object.entries(cond).every(([op, arg]) => {
                if (op === '$ne') return Array.isArray(v) ? !v.includes(arg) : v !== arg;
                if (op === '$in') return arg.includes(v);
                if (op === '$gte') return v != null && v >= arg;
                if (op === '$lte') return v != null && v <= arg;
                if (op === '$lt') return v != null && v < arg;
                if (op === '$type') return typeof v === arg;
                throw new Error(`unsupported ${op}`);
            });
        }
        if (Array.isArray(v)) return v.includes(cond);
        return v === cond;
    });
    const value = (doc, expr) => {
        if (typeof expr === 'string' && expr.startsWith('$')) return get(doc, expr.slice(1));
        if (expr && expr.$arrayElemAt) return (value(doc, expr.$arrayElemAt[0]) || [])[expr.$arrayElemAt[1]];
        return expr;
    };
    const aggregate = (rows, pipeline) => {
        let out = rows;
        for (const stage of pipeline) {
            if (stage.$match) out = out.filter((r) => matches(r, stage.$match));
            else if (stage.$group) {
                const groups = new Map();
                for (const r of out) {
                    const id = value(r, stage.$group._id);
                    if (!groups.has(id)) groups.set(id, { _id: id });
                    const g = groups.get(id);
                    for (const [name, acc] of Object.entries(stage.$group)) {
                        if (name === '_id') continue;
                        if (acc.$sum !== undefined) g[name] = (g[name] || 0) + acc.$sum;
                        const v = acc.$min ? value(r, acc.$min) : acc.$max ? value(r, acc.$max) : undefined;
                        if (acc.$min && (g[name] === undefined || v < g[name])) g[name] = v;
                        if (acc.$max && (g[name] === undefined || v > g[name])) g[name] = v;
                    }
                }
                out = [...groups.values()];
            } else if (stage.$sort) {
                const [field, dir] = Object.entries(stage.$sort)[0];
                out = [...out].sort((a, b) => (a[field] - b[field]) * dir);
            }
        }
        return { toArray: async () => out };
    };
    const cursor = (rows) => ({
        project: () => cursor(rows),
        sort: (spec) => { const [f, d] = Object.entries(spec)[0]; return cursor([...rows].sort((a, b) => (a[f] - b[f]) * d)); },
        limit: (n) => cursor(rows.slice(0, n)),
        toArray: async () => rows,
    });
    const collection = (name) => {
        const rows = (data[name] = data[name] || []);
        return {
            find: (f = {}) => cursor(rows.filter((r) => matches(r, f))),
            findOne: async (f) => rows.find((r) => matches(r, f)) || null,
            countDocuments: async (f = {}) => rows.filter((r) => matches(r, f)).length,
            distinct: async (field, f = {}) => [...new Set(rows.filter((r) => matches(r, f)).map((r) => get(r, field)))],
            aggregate: (pipeline) => aggregate(rows, pipeline),
            insertOne: async (doc) => { rows.push(doc); return { acknowledged: true }; },
            updateOne: async (f, update) => {
                const doc = rows.find((r) => matches(r, f));
                if (!doc) return { modifiedCount: 0 };
                for (const [k, v] of Object.entries(update.$set || {})) {
                    const parts = k.split('.');
                    let target = doc;
                    for (const p of parts.slice(0, -1)) target = (target[p] = target[p] || {});
                    target[parts[parts.length - 1]] = v;
                }
                for (const k of Object.keys(update.$unset || {})) delete doc[k];
                return { modifiedCount: 1 };
            },
        };
    };
    return { collection, data };
};

const card = (userId, contentId, lang, createdAgo, dueIn = -HOUR) => ({
    userId, contentType: 'word', contentId, tags: [lang], suspended: false,
    dateCreated: ago(createdAgo), nextReviewDate: new Date(EVENING.getTime() + dueIn),
});

test('the run picks the language with the most due words, sends once, logs it, and retries a failed send', async () => {
    const db = fakeDb({
        users: [
            learner({ userId: 1, email: 'one@example.com' }),
            learner({ userId: 2, email: 'two@example.com', name: 'Bo' }),
            learner({ userId: 3, email: 'three@example.com', emailPrefs: { reviewReminders: false } }),
            learner({ userId: 4, email: 'four@example.com', lifecycleEmails: { next: ago(3 * HOUR) } }),
        ],
        words: [
            { userId: 1, wordId: 10, originalWord: '밤', translatedWord: 'night', sentenceId: 500, dateSaved: ago(2 * DAY) },
            { userId: 1, wordId: 11, originalWord: '잠', translatedWord: 'sleep', dateSaved: ago(2 * DAY) },
            { userId: 1, wordId: 12, originalWord: '夜', translatedWord: 'night', dateSaved: ago(2 * DAY) },
            { userId: 2, wordId: 20, originalWord: '보다', translatedWord: 'to see', dateSaved: ago(3 * DAY) },
            { userId: 3, wordId: 30, originalWord: '오늘', translatedWord: 'today', dateSaved: ago(3 * DAY) },
            { userId: 4, wordId: 40, originalWord: '내일', translatedWord: 'tomorrow', dateSaved: ago(3 * DAY) },
        ],
        flashcards: [
            card(1, 10, 'ko', 2 * DAY, -2 * HOUR), card(1, 11, 'ko', 2 * DAY, -HOUR), card(1, 12, 'ja', 2 * DAY),
            card(1, 99, 'ko', 2 * DAY, 3 * DAY), // not due yet
            card(2, 20, 'ko', 3 * DAY), card(3, 30, 'ko', 3 * DAY), card(4, 40, 'ko', 3 * DAY),
        ],
        flashcard_decks: [{ userId: 1, language: 'ko', deckId: 55 }],
        sentences: [{ sentenceId: 500, userId: 1, text: '밤에 잠이 안 와요.' }],
        study_progress: [],
        email_log: [],
    });

    const sent = [];
    const first = await runReviewEmails({
        db, now: EVENING, delayMs: 0, secret: 's',
        send: async (mail) => {
            if (mail.to === 'two@example.com') throw new Error('mail host down');
            sent.push(mail);
        },
    });
    assert.deepStrictEqual(first, { sent: 1, failed: 1, skipped: 0 });
    assert.strictEqual(sent.length, 1);
    assert.strictEqual(sent[0].to, 'one@example.com');
    assert.strictEqual(sent[0].subject, 'Do you still remember 밤?'); // the most overdue word
    assert.match(sent[0].text, /from this sentence:\n\n밤에 잠이 안 와요\./);
    assert.match(sent[0].text, /1 more word is due after it/);
    assert.match(sent[0].text, /\/cards\/55\/study\?word=10&utm_source=email/);
    assert.match(sent[0].text, /review-off\?u=1&t=[0-9a-f]{64}/);
    const users = db.data.users;
    assert.deepStrictEqual(users[0].reviewEmail, { day: '2026-12-22', sentAt: EVENING, ignored: 1 });
    assert.strictEqual(users[1].reviewEmail, undefined); // released so a later run can retry
    assert.strictEqual(db.data.email_log.length, 1);
    assert.strictEqual(db.data.email_log[0].userId, 1);
    assert.strictEqual(db.data.email_log[0].type, 'review');
    assert.strictEqual(db.data.email_log[0].v, 2);

    // The next run (still 6pm there): the failed one goes, nobody gets a second email
    const second = await runReviewEmails({ db, now: new Date(EVENING.getTime() + 20 * 60 * 1000), delayMs: 0, secret: 's', send: async (m) => sent.push(m) });
    assert.deepStrictEqual(second, { sent: 1, failed: 0, skipped: 0 });
    assert.deepStrictEqual(sent.map((m) => m.to), ['one@example.com', 'two@example.com']);
    assert.match(sent[1].text, /\/cards\?utm_source=email/); // no deck found: the Review page
});

test('snapshot: review reminders sent, and how many were followed by a review within 48 hours', async () => {
    const { buildEmails } = require('../controllers/admin/snapshot');
    const now = new Date('2026-12-30T12:00:00Z');
    const at = (ms) => new Date(now.getTime() - ms);
    const db = fakeDb({
        users: [
            { userId: 1, lifecycleEmails: { next: at(2 * HOUR) } },
            { userId: 2, emailPrefs: { reviewReminders: false } },
            { userId: 3 },
        ],
        email_log: [
            { type: 'review', userId: 1, sentAt: at(3 * HOUR) },
            { type: 'review', userId: 1, sentAt: at(3 * DAY), v: 2 },   // reviewed 20h later
            { type: 'review', userId: 3, sentAt: at(4 * DAY) },   // reviewed 3 days later: too late
            { type: 'review', userId: 3, sentAt: at(12 * DAY) },  // too old for either count
        ],
        study_progress: [
            { userId: 1, lastUpdated: at(3 * DAY - 20 * HOUR) },
            { userId: 3, lastUpdated: at(DAY) },
        ],
    });
    const { sent, review } = await buildEmails(db, now);
    assert.strictEqual(sent['24h'].review, 1);
    assert.strictEqual(sent['7d'].review, 3);
    assert.strictEqual(sent['24h'].next, 1);
    assert.deepStrictEqual(review, {
        enabled: false, people7d: 2,
        reviewedIn48h: { sent: 2, reviewed: 1, byVersion: { 1: { sent: 1, reviewed: 0 }, 2: { sent: 1, reviewed: 1 } } },
        stopped: 1,
    });
});
