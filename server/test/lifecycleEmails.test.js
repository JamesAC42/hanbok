const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
    EMAIL_TYPES,
    isEnabled,
    getUnsubscribeSecret,
    signUnsubscribeToken,
    verifyUnsubscribeToken,
    skipReason,
    isEligibleForLimit,
    isEligibleForNext,
    nextSentenceFor,
    keepWordsFrom,
    sendNewUserEmailTest,
    isEligibleForDay3,
    isEligibleForWinback,
    renderEmail,
    runLifecycleEmails,
} = require('../services/lifecycleEmails');

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-10-07T12:00:00Z');
const WEEK_START = new Date('2026-10-04T00:00:00Z');
const daysAgo = (n) => new Date(NOW.getTime() - n * DAY);
const SECRET = 'test-secret';

const freeUser = (overrides = {}) => ({
    userId: 42, name: 'Mina Park', email: 'mina@example.com', tier: 0,
    verified: true, dateCreated: daysAgo(5), ...overrides,
});

test('switch needs both flags and a secret', () => {
    assert.equal(isEnabled({}), false);
    assert.equal(isEnabled({ LIFECYCLE_EMAILS_ENABLED: 'true', SESSION_SECRET: 's' }), false);
    assert.equal(isEnabled({ EMAIL_ENABLED: 'true', SESSION_SECRET: 's' }), false);
    assert.equal(isEnabled({ LIFECYCLE_EMAILS_ENABLED: 'true', EMAIL_ENABLED: 'true' }), false);
    assert.equal(isEnabled({ LIFECYCLE_EMAILS_ENABLED: 'true', EMAIL_ENABLED: 'true', SESSION_SECRET: 's' }), true);
    assert.equal(getUnsubscribeSecret({ EMAIL_UNSUBSCRIBE_SECRET: 'a', SESSION_SECRET: 'b' }), 'a');
    assert.equal(getUnsubscribeSecret({ SESSION_SECRET: 'b' }), 'b');
});

test('skipReason covers paid, unverified, unsubscribed and missing email', () => {
    assert.equal(skipReason(freeUser()), null);
    assert.equal(skipReason(freeUser({ tier: 1 })), 'paid');
    assert.equal(skipReason(freeUser({ tier: 2 })), 'paid');
    assert.equal(skipReason(freeUser({ verified: false })), 'unverified');
    // Google users have no verified flag and count as verified
    assert.equal(skipReason(freeUser({ verified: undefined, googleId: 'g1' })), null);
    assert.equal(skipReason(freeUser({ verified: false, googleId: 'g1' })), null);
    assert.equal(skipReason(freeUser({ emailPrefs: { marketing: false } })), 'unsubscribed');
    assert.equal(skipReason(freeUser({ emailPrefs: { marketing: true } })), null);
    assert.equal(skipReason(freeUser({ email: '' })), 'no-email');
    assert.equal(skipReason(freeUser({ email: undefined })), 'no-email');
});

test('limit email: at the cap this week, at most once per 30 days', () => {
    const { FREE_WEEKLY_SENTENCES } = require('../utils/sentenceQuota');
    const atCap = { weekSentences: FREE_WEEKLY_SENTENCES, weekStartDate: WEEK_START };
    assert.equal(isEligibleForLimit(freeUser(), atCap, NOW, WEEK_START), true);
    assert.equal(isEligibleForLimit(freeUser(), { ...atCap, weekSentences: FREE_WEEKLY_SENTENCES - 1 }, NOW, WEEK_START), false);
    // usage from last week doesn't count
    assert.equal(isEligibleForLimit(freeUser(), { ...atCap, weekStartDate: daysAgo(10) }, NOW, WEEK_START), false);
    assert.equal(isEligibleForLimit(freeUser(), null, NOW, WEEK_START), false);
    assert.equal(isEligibleForLimit(freeUser({ lifecycleEmails: { limit: daysAgo(10) } }), atCap, NOW, WEEK_START), false);
    assert.equal(isEligibleForLimit(freeUser({ lifecycleEmails: { limit: daysAgo(31) } }), atCap, NOW, WEEK_START), true);
    assert.equal(isEligibleForLimit(freeUser({ tier: 1 }), atCap, NOW, WEEK_START), false);
    assert.equal(isEligibleForLimit(freeUser({ emailPrefs: { marketing: false } }), atCap, NOW, WEEK_START), false);
});

test('day3 email: verified, 3-7 days old, at least one analysis, once ever', () => {
    assert.equal(isEligibleForDay3(freeUser({ dateCreated: daysAgo(3) }), 1, NOW), true);
    assert.equal(isEligibleForDay3(freeUser({ dateCreated: daysAgo(7) }), 1, NOW), true);
    assert.equal(isEligibleForDay3(freeUser({ dateCreated: daysAgo(2) }), 1, NOW), false);
    assert.equal(isEligibleForDay3(freeUser({ dateCreated: daysAgo(8) }), 1, NOW), false);
    assert.equal(isEligibleForDay3(freeUser(), 0, NOW), false);
    assert.equal(isEligibleForDay3(freeUser({ verified: false }), 5, NOW), false);
    assert.equal(isEligibleForDay3(freeUser({ lifecycleEmails: { day3: daysAgo(1) } }), 5, NOW), false);
    assert.equal(isEligibleForDay3(freeUser({ tier: 2 }), 5, NOW), false);
});

test('winback email: 3+ analyses, last one 14-60 days ago, once ever', () => {
    assert.equal(isEligibleForWinback(freeUser(), 3, daysAgo(14), NOW), true);
    assert.equal(isEligibleForWinback(freeUser(), 3, daysAgo(60), NOW), true);
    assert.equal(isEligibleForWinback(freeUser(), 2, daysAgo(20), NOW), false);
    assert.equal(isEligibleForWinback(freeUser(), 5, daysAgo(13), NOW), false);
    assert.equal(isEligibleForWinback(freeUser(), 5, daysAgo(61), NOW), false);
    assert.equal(isEligibleForWinback(freeUser(), 5, null, NOW), false);
    assert.equal(isEligibleForWinback(freeUser({ lifecycleEmails: { winback: daysAgo(100) } }), 5, daysAgo(20), NOW), false);
    assert.equal(isEligibleForWinback(freeUser({ emailPrefs: { marketing: false } }), 5, daysAgo(20), NOW), false);
});

test('unsubscribe tokens sign and verify', () => {
    const token = signUnsubscribeToken(42, SECRET);
    assert.match(token, /^[0-9a-f]{64}$/);
    assert.equal(verifyUnsubscribeToken(42, token, SECRET), true);
    assert.equal(verifyUnsubscribeToken('42', token, SECRET), true);
    assert.equal(verifyUnsubscribeToken(43, token, SECRET), false);
    assert.equal(verifyUnsubscribeToken(42, token, 'other-secret'), false);
    assert.equal(verifyUnsubscribeToken(42, token.slice(0, 10), SECRET), false);
    assert.equal(verifyUnsubscribeToken(42, undefined, SECRET), false);
    assert.equal(verifyUnsubscribeToken(42, ['x'], SECRET), false);
    assert.equal(verifyUnsubscribeToken(42, token, null), false);
});

test('templates carry the unsubscribe link, header and UTM tags', () => {
    const token = signUnsubscribeToken(42, SECRET);
    const unsub = `https://hanbokstudy.com/api/email/unsubscribe?u=42&t=${token}`;
    for (const type of EMAIL_TYPES) {
        const mail = renderEmail(type, { name: 'Mina Park', userId: 42, secret: SECRET });
        assert.ok(mail.subject.length > 0, type);
        assert.ok(mail.html.includes(unsub.replace(/&/g, '&amp;')), `${type} html unsubscribe`);
        assert.ok(mail.text.includes(unsub), `${type} text unsubscribe`);
        assert.equal(mail.headers['List-Unsubscribe'], `<${unsub}>`);
        assert.ok(mail.html.includes(`utm_source=email&amp;utm_medium=lifecycle&amp;utm_campaign=${type}`), `${type} html utm`);
        assert.ok(mail.text.includes(`utm_source=email&utm_medium=lifecycle&utm_campaign=${type}`), `${type} text utm`);
        assert.ok(mail.text.includes('Hi Mina,'), `${type} greeting`);
        assert.ok(!/gradient/i.test(mail.html), `${type} no gradients`);
    }
    const limit = renderEmail('limit', { name: 'x', userId: 1, secret: SECRET });
    assert.ok(limit.text.includes('$40 a year'));
    assert.ok(limit.text.includes('Sunday'));
    assert.ok(limit.html.includes('https://hanbokstudy.com/pricing?utm_source=email'));
    const day3 = renderEmail('day3', { name: 'x', userId: 1, secret: SECRET });
    assert.ok(day3.text.includes('https://hanbokstudy.com/home?'), 'day3 without a sentence opens Home');
    assert.ok(!/\/library|\/my-grammar|\/extension/.test(day3.text), 'day3 v2 is no longer a feature list');
    assert.ok(renderEmail('winback', { name: 'x', userId: 1, secret: SECRET }).text.includes('https://hanbokstudy.com/learn?'));
});

test('templates escape the user name in HTML', () => {
    const mail = renderEmail('day3', { name: '<script>x</script>', userId: 1, secret: SECRET });
    assert.ok(!mail.html.includes('<script>'));
    assert.ok(mail.html.includes('&lt;script&gt;'));
});

// Minimal fake of the Mongo calls the run makes, to check claim-before-send,
// the per-run cap and release of the claim when a send fails.
const fakeDb = ({ users, rateLimits = [], sentences = [] }) => {
    const get = (doc, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), doc);
    const matches = (doc, filter) => Object.entries(filter).every(([key, cond]) => {
        if (key === '$or') return cond.some((f) => matches(doc, f));
        const v = get(doc, key);
        if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
            return Object.entries(cond).every(([op, arg]) => {
                if (op === '$exists') return (v !== undefined) === arg;
                if (op === '$ne') return v !== arg;
                if (op === '$in') return arg.includes(v);
                if (op === '$gte') return v != null && v >= arg;
                if (op === '$lte') return v != null && v <= arg;
                if (op === '$lt') return v != null && v < arg;
                if (op === '$type') return typeof v === arg;
                if (op === '$not') return !matches({ x: v }, { x: arg });
                if (op === '$gt') return v != null && v > arg;
                throw new Error(`unsupported ${op}`);
            });
        }
        return v === cond;
    });
    const cursor = (rows) => ({ project: () => cursor(rows), toArray: async () => rows });
    const collections = {
        users: {
            find: (f) => cursor(users.filter((u) => matches(u, f))),
            updateOne: async (f, update) => {
                const doc = users.find((u) => matches(u, f));
                if (!doc) return { modifiedCount: 0 };
                for (const [k, v] of Object.entries(update.$set || {})) {
                    const [a, b] = k.split('.');
                    doc[a] = { ...(doc[a] || {}), [b]: v };
                }
                for (const k of Object.keys(update.$unset || {})) {
                    const [a, b] = k.split('.');
                    if (doc[a]) delete doc[a][b];
                }
                return { modifiedCount: 1 };
            },
        },
        rate_limits: { find: (f) => cursor(rateLimits.filter((r) => matches(r, f))) },
        sentences: {
            find: (f) => cursor(sentences.filter((s) => matches(s, f))),
            aggregate: (pipeline) => {
                let rows = sentences.filter((s) => matches(s, pipeline[0].$match));
                const groups = new Map();
                for (const s of rows) {
                    const g = groups.get(s.userId) || { _id: s.userId, count: 0, last: null };
                    g.count++;
                    if (!g.last || s.dateCreated > g.last) g.last = s.dateCreated;
                    groups.set(s.userId, g);
                }
                rows = [...groups.values()];
                if (pipeline[2]) rows = rows.filter((r) => matches(r, pipeline[2].$match));
                return { toArray: async () => rows };
            },
        },
    };
    return { collection: (name) => collections[name] };
};

test('run claims before sending, caps, and releases the claim on failure', async () => {
    const users = [1, 2, 3].map((id) => freeUser({ userId: id, email: `u${id}@example.com`, dateCreated: daysAgo(4) }));
    users.push(freeUser({ userId: 4, email: 'paid@example.com', tier: 1, dateCreated: daysAgo(4) }));
    const sentences = [1, 2, 3, 4].map((id) => ({ userId: id, dateCreated: daysAgo(1) }));
    const db = fakeDb({ users, sentences });

    const sent = [];
    const summary = await runLifecycleEmails({
        db, now: NOW, cap: 2, delayMs: 0, secret: SECRET,
        send: async (mail) => {
            // the claim is already recorded when the send happens
            assert.ok(users.find((u) => u.email === mail.to).lifecycleEmails.day3);
            if (mail.to === 'u2@example.com') throw new Error('smtp down');
            sent.push(mail.to);
        },
    });
    assert.deepEqual(sent, ['u1@example.com']);
    assert.equal(summary.day3, 1);
    assert.equal(summary.failed, 1);
    assert.equal(users[1].lifecycleEmails.day3, undefined, 'claim released after failure');
    assert.equal(users[2].lifecycleEmails, undefined, 'cap stopped the run');
    assert.equal(users[3].lifecycleEmails, undefined, 'paid user skipped');

    // A second run never re-sends to user 1
    const again = [];
    await runLifecycleEmails({ db, now: NOW, delayMs: 0, secret: SECRET, send: async (m) => again.push(m.to) });
    assert.deepEqual(again.sort(), ['u2@example.com', 'u3@example.com']);
});

test('next: 20-72 hours old with 0 or 1 analyses, once, on any plan', () => {
    const hoursAgo = (h) => new Date(NOW.getTime() - h * 60 * 60 * 1000);
    assert.equal(isEligibleForNext(freeUser({ dateCreated: hoursAgo(30) }), 1, NOW), true);
    assert.equal(isEligibleForNext(freeUser({ dateCreated: hoursAgo(30) }), 0, NOW), true);
    assert.equal(isEligibleForNext(freeUser({ dateCreated: hoursAgo(30) }), 2, NOW), false, 'a second breakdown means they came back');
    assert.equal(isEligibleForNext(freeUser({ dateCreated: hoursAgo(30) }), 3, NOW), false);
    assert.equal(isEligibleForNext(freeUser({ dateCreated: hoursAgo(10) }), 1, NOW), false);
    assert.equal(isEligibleForNext(freeUser({ dateCreated: hoursAgo(80) }), 1, NOW), false);
    assert.equal(isEligibleForNext(freeUser({ dateCreated: hoursAgo(30), lifecycleEmails: { next: daysAgo(1) } }), 1, NOW), false);
    assert.equal(isEligibleForNext(freeUser({ dateCreated: hoursAgo(30), tier: 2 }), 1, NOW), true, 'card trials and new payers get it too');
    assert.equal(isEligibleForNext(freeUser({ dateCreated: hoursAgo(30), tier: 2, emailPrefs: { marketing: false } }), 1, NOW), false);
});

test('next: paid and trial accounts are not told about the free limit', () => {
    const sentence = nextSentenceFor(1, 'ko');
    const free = renderEmail('next', { name: 'x', userId: 1, secret: SECRET, data: { count: 1, sentence } });
    const paid = renderEmail('next', { name: 'x', userId: 1, secret: SECRET, data: { count: 1, sentence, paid: true } });
    assert.match(free.text, /free account has \d+ breakdowns a week/);
    assert.doesNotMatch(paid.text, /free account/);
    assert.match(paid.text, /no weekly limit/);
    assert.doesNotMatch(paid.html, /free Hanbok account/);
    assert.match(free.html, /free Hanbok account/);
});

test('run: the next email reaches a card trial with one breakdown, and skips anyone with two', async () => {
    const hoursAgo = (h) => new Date(NOW.getTime() - h * 60 * 60 * 1000);
    const users = [
        freeUser({ userId: 1, email: 'trial@example.com', tier: 2, dateCreated: hoursAgo(30) }),
        freeUser({ userId: 2, email: 'two@example.com', dateCreated: hoursAgo(30) }),
        freeUser({ userId: 3, email: 'one@example.com', dateCreated: hoursAgo(30) }),
    ];
    const db = fakeDb({ users, sentences: [
        { userId: 1, dateCreated: hoursAgo(29) },
        { userId: 2, dateCreated: hoursAgo(29) }, { userId: 2, dateCreated: hoursAgo(5) },
        { userId: 3, dateCreated: hoursAgo(29) },
    ] });
    const sent = [];
    await runLifecycleEmails({ db, now: NOW, delayMs: 0, secret: SECRET, types: ['next'], send: async (m) => sent.push(m) });
    assert.deepEqual(sent.map((m) => m.to).sort(), ['one@example.com', 'trial@example.com']);
    assert.match(sent.find((m) => m.to === 'trial@example.com').text, /no weekly limit/);
    assert.equal(users[1].lifecycleEmails, undefined);
});

test('next: a sentence in their language, linked into the analyzer', () => {
    assert.equal(nextSentenceFor(3, 'ja').lang, 'ja');
    assert.equal(nextSentenceFor(3, 'es').lang, 'ko');
    const sentence = nextSentenceFor(1, 'ko');
    const mail = renderEmail('next', { name: 'Mina Park', userId: 1, secret: SECRET, data: { count: 1, sentence } });
    assert.ok(mail.subject.includes(sentence.text));
    assert.ok(mail.text.includes(`${sentence.text} (${sentence.en})`));
    assert.ok(mail.text.includes('https://hanbokstudy.com/analyze?text='));
    assert.equal(new URL(mail.text.match(/Break it down: (\S+)/)[1]).searchParams.get('text'), sentence.text);
    assert.ok(mail.text.includes('Korean sentence to break down next'));
    const first = renderEmail('next', { name: 'x', userId: 1, secret: SECRET, data: { count: 0, sentence } });
    assert.ok(first.text.includes('to start with'));
});

test('enabledTypes: LIFECYCLE_EMAIL_TYPES picks which emails send', () => {
    const { enabledTypes } = require('../services/lifecycleEmails');
    assert.deepStrictEqual(enabledTypes({}), ['limit', 'next', 'day3', 'winback']);
    assert.deepStrictEqual(enabledTypes({ LIFECYCLE_EMAIL_TYPES: '' }), ['limit', 'next', 'day3', 'winback']);
    assert.deepStrictEqual(enabledTypes({ LIFECYCLE_EMAIL_TYPES: 'next, day3,limit' }), ['limit', 'next', 'day3']);
    assert.deepStrictEqual(enabledTypes({ LIFECYCLE_EMAIL_TYPES: 'next,bogus' }), ['next']);
});

test('run sends only the enabled types', async () => {
    const users = [freeUser({ userId: 1, email: 'u1@example.com', dateCreated: daysAgo(4) })];
    const db = fakeDb({ users, sentences: [{ userId: 1, dateCreated: daysAgo(1) }] });
    const sent = [];
    const summary = await runLifecycleEmails({ db, now: NOW, delayMs: 0, secret: SECRET, types: ['next', 'limit'], send: async (m) => sent.push(m.to) });
    assert.deepEqual(sent, []);
    assert.equal(summary.day3, 0);
    assert.equal(users[0].lifecycleEmails, undefined, 'nothing claimed for a paused type');
});


test('next: picks up to two content words from their own breakdown', () => {
    const components = [
        { text: '저는', dictionary_form: '저', type: 'pronoun', meaning: { description: 'I (humble)' } },
        { text: '민수랑', dictionary_form: '민수', type: 'proper noun', meaning: { description: 'Minsu (name)' } },
        { text: '배고파서', dictionary_form: '배고프다', type: 'descriptive_verb', meaning: { description: 'to be hungry, starving; also used loosely' } },
        { text: '라면을', dictionary_form: '라면', type: 'noun', meaning: { description: 'ramyeon (instant noodles)' } },
        { text: '먹을', dictionary_form: '먹다', type: 'action_verb', meaning: { description: 'to eat' } },
        { text: '거예요', dictionary_form: '거', type: 'bound noun', meaning: { description: 'thing' } },
    ];
    assert.deepEqual(keepWordsFrom(components), [
        { word: '배고프다', meaning: 'to be hungry, starving' },
        { word: '라면', meaning: 'ramyeon' },
    ]);
    const easy = (w, type = 'noun') => ({ dictionary_form: w, type, meaning: { description: `meaning of ${w}` } });
    assert.deepEqual(keepWordsFrom([easy('오늘'), easy('친구'), easy('떡볶이'), easy('먹다', 'action_verb')]).map((w) => w.word), ['떡볶이'],
        'common first-week words are dropped when a rarer one is there');
    assert.deepEqual(keepWordsFrom([easy('오늘'), easy('친구'), easy('먹다', 'action_verb')]).map((w) => w.word), ['오늘', '친구'],
        'only common words: still shows two');
    assert.deepEqual(keepWordsFrom(undefined), []);
    assert.deepEqual(keepWordsFrom([{ type: 'noun', dictionary_form: '집' }]), [], 'no meaning, no word');
});

test('next: with one breakdown, the email is about their own sentence and links back to it', () => {
    const sentence = nextSentenceFor(1, 'ko');
    const first = { text: '배고파서 라면을 먹을 거예요.', key: 'AbCdEfGhIjKl', words: [{ word: '배고프다', meaning: 'to be hungry' }, { word: '라면', meaning: 'ramyeon' }] };
    const mail = renderEmail('next', { name: 'Mina Park', userId: 1, secret: SECRET, data: { count: 1, sentence, first } });
    assert.equal(mail.subject, '배고프다 and 라면, from your sentence');
    assert.ok(mail.text.includes('배고파서 라면을 먹을 거예요.'));
    assert.ok(mail.text.includes('배고프다: to be hungry'));
    const open = new URL(mail.text.match(/Open my breakdown: (\S+)/)[1]);
    assert.equal(open.pathname, '/sentence/AbCdEfGhIjKl');
    assert.equal(open.searchParams.get('utm_campaign'), 'next');
    assert.ok(mail.text.includes(`Or try a new one, ${sentence.text}`));
    const noWords = renderEmail('next', { name: 'x', userId: 1, secret: SECRET, data: { count: 1, sentence, first: { ...first, words: [] } } });
    assert.match(noWords.subject, /^Your sentence on Hanbok: /);
    assert.doesNotMatch(noWords.text, /worth keeping/);
});

test('run: the one-breakdown email uses their own sentence', async () => {
    const hoursAgo = (h) => new Date(NOW.getTime() - h * 60 * 60 * 1000);
    const users = [freeUser({ userId: 7, email: 'one@example.com', dateCreated: hoursAgo(30) })];
    const db = fakeDb({ users, sentences: [{
        userId: 7, dateCreated: hoursAgo(29), text: '라면 먹고 싶어요.', publicId: 'ZyXwVuTsRqPo',
        analysis: { components: [{ text: '라면', dictionary_form: '라면', type: 'noun', meaning: { description: 'ramyeon' } }] },
    }] });
    const sent = [];
    await runLifecycleEmails({ db, now: NOW, delayMs: 0, secret: SECRET, types: ['next'], send: async (m) => sent.push(m) });
    assert.equal(sent.length, 1);
    assert.equal(sent[0].subject, '라면, from your sentence');
    assert.ok(sent[0].text.includes('/sentence/ZyXwVuTsRqPo'));
    assert.ok(sent[0].text.includes('라면: ramyeon'));
});

test('send-test: every new-learner email goes once to the admin, marked as a test', async () => {
    const got = [];
    const r = await sendNewUserEmailTest({ to: 'me@x.com', userId: 1, name: 'James', secret: SECRET, send: async (m) => got.push(m) });
    assert.equal(r.sent, 7);
    assert.equal(got.length, 7);
    assert.ok(got.every((m) => m.to === 'me@x.com' && m.subject.startsWith('[test] ') && m.html && m.text));
    assert.ok(got.some((m) => m.subject.includes('from your sentence')), 'has the own-sentence day-after email');
    assert.ok(got.some((m) => m.subject.includes('streak')), 'has the streak control');
    await assert.rejects(sendNewUserEmailTest({ to: 'me@x.com', secret: '' , send: async () => {} }));
});

test('day3 v2: a plain note from James with one question and a link back to their last breakdown', () => {
    const prev = process.env.EMAIL_USER;
    process.env.EMAIL_USER = 'hello@example.com';
    try {
        const mail = renderEmail('day3', { name: 'Mina Park', userId: 1, secret: SECRET, data: { lang: 'ja', last: { text: '毎日日本語を勉強しています。', key: 'p1' } } });
        assert.equal(mail.subject, 'What are you learning Japanese for?');
        assert.equal(mail.from, '"James from Hanbok" <hello@example.com>');
        assert.match(mail.text, /^Hi Mina,/);
        assert.match(mail.text, /Just reply with a line/);
        assert.match(mail.text, /毎日日本語を勉強しています。/);
        assert.match(mail.text, /Open my last breakdown: https:\/\/hanbokstudy\.com\/sentence\/p1\?utm_source=email&utm_medium=lifecycle&utm_campaign=day3/);
        assert.match(mail.html, /<a href="https:\/\/hanbokstudy\.com\/sentence\/p1\?[^"]*"[^>]*>Open my last breakdown<\/a>/);
        assert.ok(!/Hanbok<\/p>/.test(mail.html.split('Hi Mina')[0]), 'no logo header');
        // Other emails keep the default sender
        assert.equal(renderEmail('limit', { name: 'x', userId: 1, secret: SECRET }).from, undefined);
    } finally {
        if (prev === undefined) delete process.env.EMAIL_USER; else process.env.EMAIL_USER = prev;
    }
});

test('day3 run: sends v2 with their latest sentence and records the version', async () => {
    const now = new Date('2026-12-30T12:00:00Z');
    const H = 60 * 60 * 1000;
    const users = [{ userId: 5, name: 'Ana', email: 'ana@example.com', verified: true, tier: 0, dateCreated: new Date(now - 4 * 24 * H), lifecycleEmails: { next: new Date(now - 3 * 24 * H) } }];
    const db = fakeDb({
        users,
        sentences: [
            { userId: 5, text: '첫 문장이에요.', publicId: 'a1', originalLanguage: 'ko', dateCreated: new Date(now - 4 * 24 * H) },
            { userId: 5, text: '두 번째 문장이에요.', publicId: 'a2', originalLanguage: 'ko', dateCreated: new Date(now - 3 * 24 * H) },
        ],
    });
    const sent = [];
    const summary = await runLifecycleEmails({ db, now, delayMs: 0, secret: SECRET, types: ['day3'], send: async (m) => sent.push(m) });
    assert.equal(summary.day3, 1);
    assert.equal(sent[0].subject, 'What are you learning Korean for?');
    assert.match(sent[0].text, /두 번째 문장이에요\./);
    assert.match(sent[0].text, /\/sentence\/a2\?/);
    assert.equal(users[0].lifecycleVersions.day3, 2);
});
