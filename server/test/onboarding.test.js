process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
const test = require('node:test');
const assert = require('node:assert');
const STARTER_LINES = require('../data/starterLines');
const {
    poolFor, linesFor, lineFor, planDay, isStarterLine, validateAnswers, onboardingStatus, ownLineFields, REASONS, LEVELS,
} = require('../utils/onboarding');
const { skipReason, runMorningEmails, localParts } = require('../services/morningEmails');
const { renderEmail } = require('../services/lifecycleEmails');

const DAY_MS = 24 * 60 * 60 * 1000;
const plan = (extra = {}) => ({ state: 'done', at: new Date('2026-12-16T15:00:00Z'), lang: 'ko', reasons: ['shows', 'songs'], level: 'new', goal: 3, ...extra });

test('every language has every reason, with short and longer lines, no repeats', () => {
    for (const [lang, byReason] of Object.entries(STARTER_LINES)) {
        for (const reason of REASONS) {
            const lines = byReason[reason];
            assert.ok(lines && lines.length >= 6, `${lang}.${reason}`);
            assert.ok(lines.some((l) => l.level === 1) && lines.some((l) => l.level === 2), `${lang}.${reason} levels`);
            lines.forEach((l) => assert.ok(l.text && l.en && [1, 2].includes(l.level), JSON.stringify(l)));
        }
        const all = Object.values(byReason).flat().map((l) => l.text);
        assert.strictEqual(new Set(all).size, all.length, `${lang} has a repeated line`);
    }
});

test('the list takes turns between the picked reasons and fits the level', () => {
    const pool = poolFor(plan());
    assert.strictEqual(pool[0].text, STARTER_LINES.ko.shows[0].text);
    assert.strictEqual(pool[1].text, STARTER_LINES.ko.songs[0].text);
    assert.ok(pool.every((l) => l.level === 1));
    assert.ok(poolFor(plan({ level: 'conversational' })).every((l) => l.level === 2));
    assert.strictEqual(poolFor(plan({ level: 'basics', reasons: ['travel'] })).length, STARTER_LINES.ko.travel.length);
    assert.deepStrictEqual(poolFor({ lang: 'fr', reasons: ['shows'], level: 'new' }), []);
});

test('day 0 is the first line, and the line moves on each local day', () => {
    const user = { onboarding: plan({ goal: 1 }), timeZone: 'America/New_York' };
    const setAt = user.onboarding.at; // 10am in New York
    assert.strictEqual(lineFor(user, setAt).text, poolFor(user.onboarding)[0].text);
    assert.strictEqual(lineFor(user, new Date(setAt.getTime() + 13 * 60 * 60 * 1000)).day, 0); // 11pm same day
    const tomorrow = lineFor(user, new Date(setAt.getTime() + 15 * 60 * 60 * 1000)); // 1am next day
    assert.strictEqual(tomorrow.day, 1);
    assert.strictEqual(tomorrow.text, poolFor(user.onboarding)[1].text);
    // Wraps around once the list runs out
    const length = poolFor(user.onboarding).length;
    assert.strictEqual(lineFor(user, new Date(setAt.getTime() + length * DAY_MS)).text, poolFor(user.onboarding)[0].text);
    assert.strictEqual(lineFor({ onboarding: { state: 'skipped' } }), null);
    assert.strictEqual(planDay({}, new Date()), 0);
});

test('a goal of 3 gives three new lines a day', () => {
    const user = { onboarding: plan({ goal: 3 }), timeZone: 'UTC' };
    const pool = poolFor(user.onboarding);
    const day0 = linesFor(user, user.onboarding.at);
    assert.deepStrictEqual(day0.lines.map((l) => l.text), pool.slice(0, 3).map((l) => l.text));
    const day1 = linesFor(user, new Date(user.onboarding.at.getTime() + DAY_MS));
    assert.strictEqual(day1.day, 1);
    assert.deepStrictEqual(day1.lines.map((l) => l.text), pool.slice(3, 6).map((l) => l.text));
    assert.strictEqual(lineFor(user, user.onboarding.at).text, pool[0].text);
});

test('only lines from your own list are free, and only once the plan is set', () => {
    const user = { onboarding: plan() };
    const mine = poolFor(user.onboarding)[3].text;
    assert.strictEqual(isStarterLine(user, `  ${mine} `, 'ko'), true);
    assert.strictEqual(isStarterLine(user, mine, 'ja'), false);
    assert.strictEqual(isStarterLine({ onboarding: { state: 'skipped' } }, mine, 'ko'), false);
    assert.strictEqual(isStarterLine(null, mine, 'ko'), false);
    const longLine = STARTER_LINES.ko.shows.find((l) => l.level === 2).text;
    assert.strictEqual(isStarterLine(user, longLine, 'ko'), false); // not on a beginner's list
    assert.strictEqual(isStarterLine(user, '아무 문장', 'ko'), false);
});

test('answers are checked', () => {
    const ok = validateAnswers({ lang: 'ja', reasons: ['songs', 'songs', 'nope'], level: 'reader', goal: '3', morningEmail: true });
    assert.deepStrictEqual(ok.answers, { lang: 'ja', reasons: ['songs'], level: 'reader', goal: 3, morningEmail: true });
    assert.ok(validateAnswers({ lang: 'fr', reasons: ['songs'], level: 'new', goal: 1 }).error);
    assert.ok(validateAnswers({ lang: 'ko', reasons: [], level: 'new', goal: 1 }).error);
    assert.ok(validateAnswers({ lang: 'ko', reasons: ['shows'], level: 'expert', goal: 1 }).error);
    assert.ok(validateAnswers({ lang: 'ko', reasons: ['shows'], level: 'new', goal: 2 }).error);
    assert.strictEqual(validateAnswers({ lang: 'ko', reasons: ['shows'], level: LEVELS[0], goal: 5, morningEmail: 'yes' }).answers.morningEmail, false);
});

test('new accounts are asked, older ones and answered ones are not', () => {
    const now = new Date('2026-12-18T00:00:00Z');
    assert.strictEqual(onboardingStatus({ dateCreated: new Date(now - DAY_MS) }, now).ask, true);
    assert.strictEqual(onboardingStatus({ dateCreated: new Date(now - 20 * DAY_MS) }, now).ask, false);
    assert.strictEqual(onboardingStatus({ dateCreated: now, onboarding: { state: 'skipped' } }, now).ask, false);
    const done = onboardingStatus({ dateCreated: now, onboarding: plan({ morningEmail: true }) }, now, { MORNING_EMAILS_ENABLED: 'true', EMAIL_ENABLED: 'true' });
    assert.strictEqual(done.state, 'done');
    assert.strictEqual(done.morningEmail, true);
    assert.strictEqual(done.emailOffer, true);
    assert.strictEqual(onboardingStatus({}, now, {}).emailOffer, false);
});

test('morning emails go at 8am local, once a day, only to people who asked', () => {
    const now = new Date('2026-12-18T13:30:00Z'); // 8:30am in New York, day 2 of the plan
    const user = { userId: 1, email: 'a@b.com', googleId: 'g', timeZone: 'America/New_York', onboarding: plan({ morningEmail: true }) };
    assert.deepStrictEqual(localParts(now, 'America/New_York'), { day: '2026-12-18', hour: 8 });
    assert.strictEqual(skipReason(user, now), null);
    assert.strictEqual(skipReason({ ...user, onboarding: plan({ morningEmail: false }) }, now), 'not-asked');
    assert.strictEqual(skipReason({ ...user, timeZone: 'Asia/Seoul' }, now), 'not-morning');
    assert.strictEqual(skipReason({ ...user, morningEmail: { day: '2026-12-18' } }, now), 'already-sent');
    assert.strictEqual(skipReason({ ...user, emailPrefs: { marketing: false } }, now), 'unsubscribed');
    assert.strictEqual(skipReason({ ...user, onboarding: plan({ morningEmail: true, at: new Date('2026-12-18T12:00:00Z') }) }, now), 'plan-set-today');
    // After two weeks it only keeps going while they study
    const old = { ...user, onboarding: plan({ morningEmail: true, at: new Date(now - 20 * DAY_MS) }) };
    assert.strictEqual(skipReason(old, now, false), 'gone-quiet');
    assert.strictEqual(skipReason(old, now, true), null);
});

test('the morning email has the line, the words to review and its own stop link', () => {
    const line = { text: '괜찮아?', en: 'Are you okay?', lang: 'ko' };
    const mail = renderEmail('morning', {
        name: 'Alex Kim', userId: 7, secret: 's',
        data: { line, due: 6, words: [{ word: '보다', meaning: 'to see' }], stopUrl: 'https://hanbokstudy.com/api/email/morning-off?u=7&t=x' },
    });
    assert.strictEqual(mail.subject, "Today's line: 괜찮아?");
    assert.match(mail.text, /괜찮아\? \(Are you okay\?\)/);
    assert.match(mail.text, /6 words ready to review: 보다 \(to see\)/);
    assert.match(mail.text, /Review your words: https:\/\/hanbokstudy\.com\/cards/);
    assert.match(mail.html, /Stop morning emails/);
    assert.match(mail.html, /unsubscribe from all/);
    const withMore = renderEmail('morning', { name: 'A', userId: 7, secret: 's', data: { line, more: [{ text: '가지 마', en: "Don't go" }] } });
    assert.match(withMore.text, /And one more from your plan: 가지 마 \(Don't go\)/);
    const noWords = renderEmail('morning', { name: '', userId: 7, secret: 's', data: { line, due: 0, words: [] } });
    assert.doesNotMatch(noWords.text, /review/i);
    assert.match(noWords.html, />Unsubscribe</);
});

// Just enough of Mongo for the morning run.
const fakeDb = ({ users, flashcards = [], words = [] }) => {
    const get = (doc, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), doc);
    const matches = (doc, filter) => Object.entries(filter).every(([key, cond]) => {
        const v = get(doc, key);
        if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
            return Object.entries(cond).every(([op, arg]) => {
                if (op === '$ne') return v !== arg;
                if (op === '$in') return arg.includes(v);
                if (op === '$gte') return v != null && v >= arg;
                if (op === '$lte') return v != null && v <= arg;
                if (op === '$type') return typeof v === arg;
                throw new Error(`unsupported ${op}`);
            });
        }
        if (Array.isArray(v)) return v.includes(cond);
        return v === cond;
    });
    const cursor = (rows) => ({
        project: () => cursor(rows), sort: () => cursor(rows), limit: (n) => cursor(rows.slice(0, n)),
        toArray: async () => rows,
    });
    const simple = (rows) => ({
        find: (f) => cursor(rows.filter((r) => matches(r, f))),
        countDocuments: async (f) => rows.filter((r) => matches(r, f)).length,
        distinct: async (field, f) => [...new Set(rows.filter((r) => matches(r, f)).map((r) => r[field]))],
    });
    const collections = {
        users: {
            ...simple(users),
            updateOne: async (f, update) => {
                const doc = users.find((u) => matches(u, f));
                if (!doc) return { modifiedCount: 0 };
                for (const [k, v] of Object.entries(update.$set || {})) {
                    const [a, b] = k.split('.');
                    if (b) doc[a] = { ...(doc[a] || {}), [b]: v }; else doc[a] = v;
                }
                for (const k of Object.keys(update.$unset || {})) delete doc[k];
                return { modifiedCount: 1 };
            },
        },
        flashcards: simple(flashcards),
        words: simple(words),
        sentences: simple([]),
        study_progress: simple([]),
    };
    return { collection: (name) => collections[name] };
};

test('the morning run claims, sends once, and lets a failed send retry', async () => {
    const now = new Date('2026-12-18T13:30:00Z');
    const base = { googleId: 'g', timeZone: 'America/New_York', onboarding: plan({ morningEmail: true }) };
    const users = [
        { ...base, userId: 1, name: 'Ana', email: 'one@example.com' },
        { ...base, userId: 2, name: 'Bo', email: 'two@example.com' },
        { ...base, userId: 3, name: 'Cy', email: 'three@example.com', onboarding: plan({ morningEmail: false }) },
    ];
    const flashcards = [{ userId: 1, contentType: 'word', contentId: 10, nextReviewDate: new Date(now - DAY_MS), tags: ['ko'] }];
    const words = [{ userId: 1, wordId: 10, originalWord: '보다', translatedWord: 'to see' }];
    const db = fakeDb({ users, flashcards, words });

    const sent = [];
    const send = async (mail) => {
        if (mail.to === 'two@example.com') throw new Error('mail host down');
        sent.push(mail);
    };
    const first = await runMorningEmails({ db, now, delayMs: 0, secret: 's', send });
    assert.deepStrictEqual(first, { sent: 1, failed: 1, skipped: 0 });
    assert.strictEqual(sent[0].to, 'one@example.com');
    assert.match(sent[0].text, /보다 \(to see\)/);
    assert.match(sent[0].text, /morning-off\?u=1&t=/);
    assert.strictEqual(users[0].morningEmail.day, '2026-12-18');
    assert.strictEqual(users[1].morningEmail, undefined); // released for the next run

    const second = await runMorningEmails({ db, now: new Date(now.getTime() + 15 * 60 * 1000), delayMs: 0, secret: 's', send: async (m) => sent.push(m) });
    assert.strictEqual(second.sent, 1);
    assert.strictEqual(sent[1].to, 'two@example.com');
    assert.strictEqual(sent.length, 2);
});

test('answers keep where the questions were opened, only from the known list', () => {
    const base = { lang: 'ko', reasons: ['shows'], level: 'new', goal: 3 };
    assert.strictEqual(validateAnswers({ ...base, source: 'after_signup' }).answers.source, 'after_signup');
    assert.strictEqual(validateAnswers({ ...base, source: 'home_card' }).answers.source, 'home_card');
    assert.strictEqual('source' in validateAnswers({ ...base, source: 'evil' }).answers, false);
    assert.strictEqual('source' in validateAnswers(base).answers, false);
});

test('snapshot splits plan-makers by source and counts the no-plan group in full weeks', async () => {
    const { buildOnboarding } = require('../controllers/admin/snapshot');
    const now = new Date('2026-12-22T12:00:00Z');
    const made = (days) => new Date(now.getTime() - days * DAY_MS);
    const users = [
        { userId: 1, dateCreated: made(10), onboarding: plan({ source: 'after_signup' }) },
        { userId: 2, dateCreated: made(9), onboarding: plan({ source: 'signup' }) },
        { userId: 3, dateCreated: made(3), onboarding: plan() },
        { userId: 4, dateCreated: made(9) },
        { userId: 5, dateCreated: made(12) },
        { userId: 6, dateCreated: made(2), onboarding: { state: 'skipped', at: made(2), source: 'after_signup' } },
    ];
    const rows = {
        users,
        sentences: [{ userId: 1, dateCreated: made(8) }, { userId: 5, dateCreated: made(6) }],
        words: [],
        study_progress: [],
    };
    const db = { collection: (name) => ({ find: () => ({ toArray: async () => rows[name] || [] }) }) };
    const out = (await buildOnboarding(db, now))['30d'];
    assert.deepStrictEqual(out.sources, { 'done:after_signup': 1, 'done:signup': 1, 'done:unknown': 1, 'skipped:after_signup': 1 });
    assert.deepStrictEqual(out.returned.doneBySource, {
        after_signup: { users: 1, cameBack: 1 }, signup: { users: 1, cameBack: 0 }, unknown: { users: 1, cameBack: 0 },
    });
    assert.deepStrictEqual(out.returned.fullWeek.none, { users: 2, cameBack: 1 });
});

test('end of the plan split: no field while off, half and half while on', () => {
    assert.deepStrictEqual(ownLineFields({}), {});
    assert.deepStrictEqual(ownLineFields({ OWN_LINE_TEST: 'true' }, () => 0.2), { ownLine: 'on' });
    assert.deepStrictEqual(ownLineFields({ OWN_LINE_TEST: 'true' }, () => 0.7), { ownLine: 'off' });
    assert.deepStrictEqual(ownLineFields({ OWN_LINE_TEST: 'all' }, () => 0.7), { ownLine: 'on' });
    assert.strictEqual(onboardingStatus({ onboarding: plan({ ownLine: 'on' }) }).ownLine, 'on');
    assert.strictEqual('ownLine' in onboardingStatus({ onboarding: plan() }), false);
});

test('saving a plan draws a half once; saving it again keeps it, and an older plan never gets one', async (t) => {
    const database = require('../database');
    let doc = { userId: 7, dateCreated: new Date() };
    t.mock.method(database, 'getDb', () => ({ collection: () => ({
        findOne: async () => doc,
        updateOne: async (_, u) => { doc = { ...doc, ...u.$set }; return { matchedCount: 1 }; },
    }) }));
    delete require.cache[require.resolve('../controllers/auth/onboarding')];
    const { saveOnboarding } = require('../controllers/auth/onboarding');
    const old = process.env.OWN_LINE_TEST;
    process.env.OWN_LINE_TEST = 'true';
    t.after(() => { if (old === undefined) delete process.env.OWN_LINE_TEST; else process.env.OWN_LINE_TEST = old; });
    const save = async () => {
        let sent;
        await saveOnboarding(
            { session: { user: { userId: 7 } }, body: { action: 'done', lang: 'ko', reasons: ['shows'], level: 'new', goal: 1, source: 'signup' } },
            { json: (b) => { sent = b; }, status() { return this; } },
        );
        return sent;
    };
    const first = await save();
    assert.ok(['on', 'off'].includes(first.onboarding.ownLine));
    assert.ok(first.today.lines.length === 1);
    for (let i = 0; i < 12; i++) assert.strictEqual((await save()).onboarding.ownLine, first.onboarding.ownLine);
    doc = { userId: 7, dateCreated: new Date(), onboarding: plan() };
    assert.strictEqual('ownLine' in (await save()).onboarding, false);
});

test('snapshot counts each half of the plan split, and who ran a line that is not ours that day', async () => {
    const { buildOnboarding } = require('../controllers/admin/snapshot');
    const now = new Date('2027-01-20T12:00:00Z');
    const made = (days, ms = 0) => new Date(now.getTime() - days * DAY_MS + ms);
    const min = 60 * 1000;
    const p = (days, ownLine) => plan({ at: made(days), ownLine });
    const ours = poolFor(plan())[0].text;
    const users = [
        { userId: 1, dateCreated: made(10), onboarding: p(10, 'on') },
        { userId: 2, dateCreated: made(10), onboarding: p(10, 'on') },
        { userId: 3, dateCreated: made(3), onboarding: p(3, 'off') },
        { userId: 4, dateCreated: made(3), onboarding: plan({ at: made(3) }) },
        // Signed up 12 days ago but made the plan yesterday: back since, no full week yet
        { userId: 5, dateCreated: made(12), onboarding: p(1, 'off') },
    ];
    const rows = {
        users,
        sentences: [
            { userId: 5, text: '계획 전이에요', originalLanguage: 'ko', dateCreated: made(9) }, // before the plan, so not a return
            { userId: 1, text: '내 문장이에요', originalLanguage: 'ko', dateCreated: made(10, 5 * min) }, // own, right after the plan
            { userId: 1, text: '또 왔어요', originalLanguage: 'ko', dateCreated: made(8) }, // came back
            { userId: 2, text: '가입 전 문장', originalLanguage: 'ko', dateCreated: made(10, -5 * min) }, // before the plan
            { userId: 2, text: ours, originalLanguage: 'ko', dateCreated: made(10, 5 * min) }, // one of ours
            { userId: 3, text: ours, originalLanguage: 'ko', dateCreated: made(3, 5 * min) },
            { userId: 4, text: '내 문장이에요', originalLanguage: 'ko', dateCreated: made(3, 5 * min) },
        ],
        words: [],
        study_progress: [],
    };
    const db = { collection: (name) => ({ find: () => ({ toArray: async () => rows[name] || [] }) }) };
    const out = (await buildOnboarding(db, now))['30d'].byOwnLine;
    assert.deepStrictEqual(out.on, {
        plans: 2, ranOwn: 1, cardTrials: 0, paying: 0, returned: { users: 2, cameBack: 1 }, fullWeek: { users: 2, cameBack: 1 },
    });
    assert.deepStrictEqual(out.off, {
        plans: 2, ranOwn: 0, cardTrials: 0, paying: 0, returned: { users: 2, cameBack: 0 }, fullWeek: { users: 0, cameBack: 0 },
    });
    assert.ok(!/문장|userId/.test(JSON.stringify(out)));
});
