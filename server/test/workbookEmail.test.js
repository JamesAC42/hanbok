const { test } = require('node:test');
const assert = require('node:assert/strict');

process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';

const {
    KEY, SAMPLE_WORKBOOK, config, isEnabled, batchSize, inWindow, endLabel, studiesKorean, skipReason,
    byRecentActivity, emailData, runWorkbookEmails, sendWorkbookTest, workbookEmailStatus,
} = require('../services/workbookEmail');
const { renderEmail } = require('../services/lifecycleEmails');

const URL_SET = 'https://hanbokmaster.gumroad.com/l/kdrama-korean-set';
const ENV = {
    WORKBOOK_EMAIL_ENABLED: 'true', EMAIL_ENABLED: 'true', SESSION_SECRET: 's',
    WORKBOOK_URL: URL_SET, WORKBOOK_SALE_END: '2027-01-06T04:59:59Z',
};
const DURING = new Date('2027-01-04T12:00:00Z');
const user = (o = {}) => ({ userId: 7, name: 'Mina Park', email: 'mina@example.com', verified: true, dateCreated: new Date('2026-12-01'), ...o });

test('switch needs its flag, EMAIL_ENABLED, a secret and the Gumroad link', () => {
    assert.equal(isEnabled(ENV), true);
    assert.equal(isEnabled({}), false);
    assert.equal(isEnabled({ ...ENV, WORKBOOK_EMAIL_ENABLED: 'false' }), false);
    assert.equal(isEnabled({ ...ENV, EMAIL_ENABLED: undefined }), false);
    assert.equal(isEnabled({ ...ENV, WORKBOOK_URL: '' }), false);
    assert.equal(isEnabled({ ...ENV, WORKBOOK_URL: 'http://example.com' }), false);
    assert.equal(batchSize({}), 40);
    assert.equal(batchSize({ WORKBOOK_EMAIL_BATCH: '9999' }), 200);
});

test('sends only inside the window and never after the launch price ends', () => {
    const cfg = config(ENV);
    assert.equal(cfg.from.toISOString(), '2027-01-03T14:00:00.000Z');
    assert.equal(cfg.until.toISOString(), '2027-01-05T17:00:00.000Z');
    assert.equal(inWindow(new Date('2027-01-03T13:59:00Z'), cfg), false);
    assert.equal(inWindow(new Date('2027-01-03T14:00:00Z'), cfg), true);
    assert.equal(inWindow(DURING, cfg), true);
    assert.equal(inWindow(new Date('2027-01-05T17:00:00Z'), cfg), false);
    // A late UNTIL still stops at the sale end.
    const late = config({ ...ENV, WORKBOOK_EMAIL_UNTIL: '2027-02-01T00:00:00Z' });
    assert.equal(inWindow(new Date('2027-01-06T05:00:00Z'), late), false);
    assert.equal(endLabel(cfg.saleEnd), 'January 5');
});

test('Korean learners only: any Korean sentence, or none yet', () => {
    assert.equal(studiesKorean(undefined), true);
    assert.equal(studiesKorean(new Set(['ko', 'ja'])), true);
    assert.equal(studiesKorean(new Set(['ja'])), false);
    assert.equal(skipReason(user(), new Set(['ko'])), null);
    assert.equal(skipReason(user(), new Set(['zh'])), 'not-korean');
    assert.equal(skipReason(user({ emailPrefs: { marketing: false } })), 'unsubscribed');
    assert.equal(skipReason(user({ verified: false })), 'unverified');
    assert.equal(skipReason(user({ verified: false, googleId: 'g' })), null);
    assert.equal(skipReason(user({ lifecycleEmails: { [KEY]: DURING } })), 'already-sent');
});

test('most recently active first, then the newest accounts with no sentences', () => {
    const rows = [
        { user: user({ userId: 1, dateCreated: new Date('2026-12-20') }) },
        { user: user({ userId: 2 }), lastSentence: new Date('2026-11-01') },
        { user: user({ userId: 3 }), lastSentence: new Date('2027-01-02') },
        { user: user({ userId: 4, dateCreated: new Date('2026-06-01') }) },
    ];
    assert.deepEqual(rows.sort(byRecentActivity).map((r) => r.user.userId), [3, 2, 1, 4]);
});

test('the email names the price, the end date, the later price and links with utm tags', () => {
    const mail = renderEmail('workbookSale', { name: 'Mina Park', userId: 7, secret: 's', data: SAMPLE_WORKBOOK });
    assert.match(mail.subject, /\$9 until January 5/);
    assert.match(mail.text, /\$19/);
    assert.match(mail.text, /\$42/);
    assert.match(mail.text, /^Hi Mina,/);
    assert.ok(mail.text.includes(`${URL_SET}?utm_source=email&utm_medium=lifecycle&utm_campaign=workbookSale`));
    assert.ok(mail.text.includes('&utm_campaign=workbookSale&hb_from=email'));
    assert.ok(mail.headers['List-Unsubscribe']);
    assert.doesNotMatch(mail.text, /\u2014/);
});

test('links the free sample only when its link is set', () => {
    const SAMPLE_URL = 'https://hanbokmaster.gumroad.com/l/kdrama-korean-sample';
    const render = (env) => renderEmail('workbookSale', { name: 'Mina', userId: 7, secret: 's', data: emailData(config(env)) });
    const withSample = render({ ...ENV, WORKBOOK_SAMPLE_URL: SAMPLE_URL });
    assert.ok(withSample.text.includes(`Or print 18 pages free first: ${SAMPLE_URL}?utm_source=email`));
    assert.ok(withSample.html.includes(SAMPLE_URL));
    assert.doesNotMatch(render(ENV).text, /18 pages free/);
    assert.doesNotMatch(render({ ...ENV, WORKBOOK_SAMPLE_URL: 'http://example.com' }).text, /18 pages free/);
});

test('waits 48 hours after a Lifetime last-day sale email', async () => {
    const saleLast = new Date('2027-01-02T16:00:00Z');
    const users = [
        user({ userId: 1, email: 'a@example.com', lifecycleEmails: { saleLast_abc: saleLast } }),
        user({ userId: 2, email: 'b@example.com', lifecycleEmails: { sale_abc: new Date('2026-12-28T12:00:00Z') } }),
    ];
    assert.equal(skipReason(users[0], new Set(['ko']), new Date('2027-01-03T15:00:00Z')), 'recent-sale-email');
    const sent = [];
    const db = fakeDb(users);
    const run = (at) => runWorkbookEmails({ db, env: ENV, now: new Date(at), delayMs: 0, send: async (m) => { sent.push(m.to); } });

    const status = await workbookEmailStatus({ db, env: ENV, now: new Date('2027-01-03T15:00:00Z') });
    assert.deepEqual([status.waiting, status.held], [2, 1]);
    await run('2027-01-03T15:00:00Z');
    assert.deepEqual(sent, ['b@example.com']);
    await run('2027-01-04T17:00:00Z');
    assert.deepEqual(sent, ['b@example.com', 'a@example.com']);
});

// Minimal fake of the users and sentences collections.
const fakeDb = (users, sentences = []) => {
    const matches = (u, q) => Object.entries(q).every(([k, v]) => {
        const val = k.split('.').reduce((o, part) => (o == null ? undefined : o[part]), u);
        if (v && typeof v === 'object' && !(v instanceof Date)) {
            if ('$exists' in v) return (val !== undefined) === v.$exists;
            if ('$ne' in v) return val !== v.$ne;
            if ('$type' in v) return typeof val === v.$type;
        }
        return val === v;
    });
    const usersCol = {
        find: (q) => ({ project: () => ({ toArray: async () => users.filter((u) => matches(u, q)) }) }),
        countDocuments: async (q) => users.filter((u) => matches(u, q)).length,
        updateOne: async (q, update) => {
            const u = users.find((x) => matches(x, q));
            if (!u) return { modifiedCount: 0 };
            for (const [k, v] of Object.entries(update.$set || {})) {
                const [a, b] = k.split('.');
                u[a] = { ...(u[a] || {}), [b]: v };
            }
            for (const k of Object.keys(update.$unset || {})) {
                const [a, b] = k.split('.');
                if (u[a]) delete u[a][b];
            }
            return { modifiedCount: 1 };
        },
    };
    const sentencesCol = {
        aggregate: () => ({
            toArray: async () => {
                const by = new Map();
                for (const s of sentences) {
                    const row = by.get(s.userId) || { _id: s.userId, langs: [], last: null };
                    if (!row.langs.includes(s.originalLanguage)) row.langs.push(s.originalLanguage);
                    if (!row.last || s.dateCreated > row.last) row.last = s.dateCreated;
                    by.set(s.userId, row);
                }
                return [...by.values()];
            },
        }),
    };
    return { collection: (name) => (name === 'sentences' ? sentencesCol : usersCol) };
};

test('a run sends once to each Korean learner, most active first, only in the window', async () => {
    const users = [
        user({ userId: 1, email: 'a@example.com' }),
        user({ userId: 2, email: 'b@example.com' }),
        user({ userId: 3, email: 'c@example.com' }),
        user({ userId: 4, email: 'd@example.com', emailPrefs: { marketing: false } }),
        user({ userId: 5, email: 'e@example.com' }),
    ];
    const sentences = [
        { userId: 1, originalLanguage: 'ko', dateCreated: new Date('2026-12-01') },
        { userId: 2, originalLanguage: 'ko', dateCreated: new Date('2027-01-02') },
        { userId: 3, originalLanguage: 'ja', dateCreated: new Date('2027-01-02') },
    ];
    const sent = [];
    const send = async (mail) => { sent.push(mail.to); };
    const db = fakeDb(users, sentences);

    const early = await runWorkbookEmails({ db, env: ENV, now: new Date('2027-01-02T00:00:00Z'), delayMs: 0, send });
    assert.equal(early.window, false);
    assert.equal(sent.length, 0);

    const first = await runWorkbookEmails({ db, env: ENV, now: DURING, cap: 2, delayMs: 0, send });
    assert.equal(first.sent, 2);
    assert.deepEqual(sent, ['b@example.com', 'a@example.com']);

    await runWorkbookEmails({ db, env: ENV, now: DURING, delayMs: 0, send });
    assert.deepEqual(sent, ['b@example.com', 'a@example.com', 'e@example.com']);

    const again = await runWorkbookEmails({ db, env: ENV, now: DURING, delayMs: 0, send });
    assert.equal(again.sent, 0);

    const status = await workbookEmailStatus({ db, env: ENV, now: DURING });
    assert.equal(status.sent, 3);
    assert.equal(status.waiting, 0);
    assert.equal(status.sendingNow, true);
});

test('the metrics snapshot gets the counts, without the link', async () => {
    const { buildWorkbookEmail, printablesFrom } = require('../controllers/admin/snapshot');
    const users = [
        user({ userId: 1, lifecycleEmails: { [KEY]: new Date('2027-01-03T14:05:00Z') } }),
        user({ userId: 2, lifecycleEmails: { saleLast_abc: new Date('2027-01-02T16:00:00Z') } }),
        user({ userId: 3 }),
    ];
    const email = await buildWorkbookEmail(fakeDb(users), new Date('2027-01-03T15:00:00Z'), ENV);
    assert.deepEqual(email, {
        enabled: true, sendingNow: true, from: '2027-01-03T14:00:00.000Z', until: '2027-01-05T17:00:00.000Z',
        sent: 1, waiting: 2, held: 1,
    });
    const printables = { cardSales: { '7d': 0, '30d': 0 } };
    assert.deepEqual(printablesFrom(printables, null, null, { email }).email, email);
    assert.equal(printablesFrom(printables, null, null).email, null);
});

test('no Gumroad link, no emails', async () => {
    const sent = [];
    const r = await runWorkbookEmails({ db: fakeDb([user()]), env: { ...ENV, WORKBOOK_URL: '' }, now: DURING, delayMs: 0, send: async (m) => { sent.push(m); } });
    assert.equal(r.window, false);
    assert.equal(sent.length, 0);
});

test('test send works before WORKBOOK_URL is set, with the sample link', async () => {
    const sent = [];
    const result = await sendWorkbookTest({ to: 'me@example.com', env: { EMAIL_ENABLED: 'true' }, secret: 's', send: async (m) => { sent.push(m); } });
    assert.deepEqual(result, { sent: 1, sample: true });
    assert.ok(sent[0].subject.startsWith('[test] '));
});
