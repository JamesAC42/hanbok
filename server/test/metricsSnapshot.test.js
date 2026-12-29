const test = require('node:test');
const assert = require('node:assert');

process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';

const { requireMetricsToken, seoFrom, revenueFrom } = require('../controllers/admin/snapshot');

const fakeRes = () => {
    const res = { statusCode: 200, body: null };
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (body) => { res.body = body; return res; };
    return res;
};
const fakeReq = (authorization) => ({ get: (name) => (name.toLowerCase() === 'authorization' ? authorization : undefined) });

const runGuard = (authorization) => {
    const res = fakeRes();
    let passed = false;
    requireMetricsToken(fakeReq(authorization), res, () => { passed = true; });
    return { passed, status: res.statusCode };
};

test('the snapshot endpoint is hidden until METRICS_TOKEN is set', () => {
    delete process.env.METRICS_TOKEN;
    assert.deepStrictEqual(runGuard('Bearer anything'), { passed: false, status: 404 });
});

test('the snapshot endpoint needs the exact bearer token', () => {
    process.env.METRICS_TOKEN = 'secret-token';
    assert.deepStrictEqual(runGuard(undefined), { passed: false, status: 401 });
    assert.deepStrictEqual(runGuard('Bearer wrong'), { passed: false, status: 401 });
    assert.deepStrictEqual(runGuard('secret-token'), { passed: false, status: 401 });
    assert.deepStrictEqual(runGuard('Bearer secret-token'), { passed: true, status: 200 });
    delete process.env.METRICS_TOKEN;
});

test('SEO numbers count search referrals and Learn/lyrics page views', () => {
    const seo = seoFrom({
        referrers: [
            { label: 'google.com', value: 10 },
            { label: 'www.google.co.kr', value: 2 },
            { label: 'search.naver.com', value: 1 },
            { label: 'tiktok.com', value: 30 },
            { label: 'googleusercontent.example', value: 5 },
        ],
        pages: [
            { label: '/learn', value: 4 },
            { label: '/learn/particles-eun-neun-vs-i-ga', value: 6 },
            { label: '/learner', value: 99 },
            { label: '/lyrics/iu-blueming', value: 3 },
            { label: '/', value: 50 },
        ],
    });
    assert.deepStrictEqual(seo, { searchReferrals: 13, learnViews: 10, lyricsViews: 3 });
});

test('revenue keeps totals and plans but no customer details', () => {
    const base = {
        available: true,
        currency: 'usd',
        mrr: 19000.4,
        subscribers: { paying: 30, trialing: 1, pastDue: 0, cancelling: 2, newInRange: 3, cancelledInRange: 1 },
        plans: [{ plan: 'Basic', interval: 'monthly', count: 20, mrr: 8000 }],
        mrrHistory: [{ date: new Date(0), mrr: 100.6, subscribers: 1 }],
        revenue: { current: { total: 5000, subscriptions: 4900, oneTime: 100, count: 9 } },
        recentPayments: [{ email: 'someone@example.com' }],
        recentSubscriptions: [{ email: 'someone@example.com' }],
    };
    const month = { ...base, subscribers: { ...base.subscribers, newInRange: 9, cancelledInRange: 4 } };
    const out = revenueFrom(base, month);
    assert.strictEqual(out.mrr, 19000);
    assert.strictEqual(out.new30d, 9);
    assert.strictEqual(out.cancelled7d, 1);
    assert.strictEqual(out.mrrHistory[0].mrr, 101);
    assert.ok(!JSON.stringify(out).includes('@'));
    assert.deepStrictEqual(revenueFrom({ available: false, reason: 'x' }, {}), { available: false, reason: 'x' });
});

test('usage depth buckets weekly breakdowns by who is using them', () => {
    const { usageDepthFrom } = require('../controllers/admin/snapshot');
    const users = new Map([[1, 'free'], [2, 'free'], [3, 'trial'], [4, 'paying']]);
    const rows = [
        { userId: 1, week: 0, count: 2 }, { userId: 1, week: 1, count: 10 },
        { userId: 2, week: 0, count: 4 }, { userId: 3, week: 0, count: 25 },
        { userId: 4, week: 0, count: 7 }, { userId: 9, week: 0, count: 3 },
    ];
    const d = usageDepthFrom(rows, users, [0, 0, 3, 12]);
    assert.deepStrictEqual(d.weekly.free, { userWeeks: 3, '1-2': 1, '3-5': 1, '6-9': 0, '10+': 1, median: 4 });
    assert.strictEqual(d.weekly.trial['10+'], 1);
    assert.strictEqual(d.weekly.paying['6-9'], 1);
    assert.deepStrictEqual(d.endedTrials, { count: 4, '0': 2, '1-4': 1, '5-9': 0, '10-19': 1, '20+': 0 });
});

test('likely bots are US and Singapore laptop visitors with no referrer', async () => {
    const { buildTraffic } = require('../controllers/admin/traffic');
    const { trafficFrom } = require('../controllers/admin/snapshot');
    const saved = { fetch: global.fetch, key: process.env.UMAMI_API_KEY, url: process.env.UMAMI_URL };
    process.env.UMAMI_API_KEY = 'k';
    process.env.UMAMI_URL = 'https://umami.test';
    const seen = [];
    global.fetch = async (href) => {
        const url = new URL(href);
        const q = Object.fromEntries(url.searchParams);
        seen.push(q);
        const ok = (body) => ({ ok: true, status: 200, json: async () => body });
        if (url.pathname.endsWith('/stats')) {
            if (q.device === 'laptop') return ok({ visitors: q.country === 'US' ? 600 : 380 });
            return ok({ pageviews: 2600, visitors: 1300, visits: 1470, bounces: 1220, totaltime: 1 });
        }
        if (url.pathname.endsWith('/metrics') && q.type === 'referrer') {
            if (q.device === 'laptop') return ok(q.country === 'US' ? [{ x: 'google.com', y: 70 }] : []);
            return ok([{ x: 'google.com', y: 200 }]);
        }
        if (url.pathname.endsWith('/pageviews')) {
            if (q.device === 'laptop') {
                // US laptops: 100 on the 10th, 500 on the 11th; SG: 380 on the 11th.
                return ok({ pageviews: [], sessions: q.country === 'US'
                    ? [{ x: '2026-11-10 00:00:00', y: 100 }, { x: '2026-11-11 00:00:00', y: 500 }]
                    : [{ x: '2026-11-11 00:00:00', y: 380 }] });
            }
            return ok({ pageviews: [], sessions: [{ x: '2026-11-10 00:00:00', y: 150 }, { x: '2026-11-11 00:00:00', y: 1000 }] });
        }
        return ok([]);
    };
    try {
        const plain = await buildTraffic({ days: 7, tz: 'UTC', now: new Date('2026-11-12T00:00:00Z') });
        assert.strictEqual(plain.likelyBots, null);
        assert.ok(!seen.some((q) => q.device), 'the admin dashboard makes no extra calls');

        const traffic = await buildTraffic({ days: 7, tz: 'UTC', now: new Date('2026-11-12T00:00:00Z'), withBots: true });
        const out = trafficFrom(traffic);
        // US: 600 laptop visitors, 70 came from a referrer; SG: 380, none did.
        assert.strictEqual(out.likelyBotVisitors, 530 + 380);
        assert.strictEqual(out.humanVisitors, 1300 - 910);
        assert.deepStrictEqual(out.likelyBots.byCountry.map((r) => r.direct), [530, 380]);

        // Daily split: US laptops x 530/600 no-referrer share, plus all SG laptops,
        // capped at the day's visitors.
        const day = (date) => traffic.series.find((d) => d.date === date);
        assert.strictEqual(day('2026-11-10').likelyBots, Math.round(100 * 530 / 600));
        assert.strictEqual(day('2026-11-11').likelyBots, Math.min(1000, Math.round(500 * 530 / 600 + 380)));
        assert.strictEqual(day('2026-11-09').likelyBots, 0);
        assert.ok(!('likelyBots' in plain.series[0]), 'no bot split without the bot numbers');
    } finally {
        global.fetch = saved.fetch;
        for (const [k, v] of [['UMAMI_API_KEY', saved.key], ['UMAMI_URL', saved.url]]) {
            if (v === undefined) delete process.env[k]; else process.env[k] = v;
        }
    }
});

test('emails: counts people sent each lifecycle email in the last day and week', async () => {
    const { buildEmails } = require('../controllers/admin/snapshot');
    const now = new Date('2026-12-16T12:00:00Z');
    const hoursAgo = (h) => new Date(now.getTime() - h * 3600 * 1000);
    const users = [
        { lifecycleEmails: { next: hoursAgo(2) } },
        { lifecycleEmails: { next: hoursAgo(30), limit: hoursAgo(5) } },
        { lifecycleEmails: { winback: hoursAgo(24 * 9) } },
        {},
    ];
    const empty = { countDocuments: async () => 0, distinct: async () => [], find: () => ({ toArray: async () => [] }) };
    const db = { collection: (name) => (name === 'email_log' ? empty : {
        countDocuments: async (query) => {
            const [field, cond] = Object.entries(query)[0];
            const type = field.split('.')[1];
            return users.filter((u) => u.lifecycleEmails?.[type] >= cond.$gte).length;
        },
        find: () => ({ toArray: async () => [] }),
    }) };
    const { enabled, sent, next } = await buildEmails(db, now);
    assert.deepStrictEqual(next.followUp, {});
    assert.equal(next.weeks.length, 9);
    assert.strictEqual(enabled, false);
    assert.deepStrictEqual(sent['24h'], { limit: 1, next: 1, day3: 0, winback: 0, review: 0 });
    assert.deepStrictEqual(sent['7d'], { limit: 1, next: 2, day3: 0, winback: 0, review: 0 });
});

test('next email numbers: follow-ups by breakdowns at send, and one-breakdown weeks', () => {
    const { nextEmailFrom, weekStartUtc } = require('../controllers/admin/snapshot');
    const DAY = 24 * 60 * 60 * 1000;
    const now = new Date('2026-12-23T12:00:00Z'); // a Wednesday
    const at = (days, hours = 0) => new Date(now.getTime() - days * DAY + hours * 60 * 60 * 1000);
    assert.equal(weekStartUtc(now).toISOString().slice(0, 10), '2026-12-21');

    const emailed = [
        { userId: 1, lifecycleEmails: { next: at(5) } }, // 1 before, one 24h after
        { userId: 2, lifecycleEmails: { next: at(5) } }, // 1 before, one 4 days after
        { userId: 3, lifecycleEmails: { next: at(6) } }, // 0 before, none after
    ];
    const cohort = [
        { userId: 10, dateCreated: at(20) }, // one on day one, back on day 3
        { userId: 11, dateCreated: at(20) }, // one on day one, never back
        { userId: 12, dateCreated: at(20) }, // two on day one
        { userId: 13, dateCreated: at(2) },  // this week, still in its first 8 days
    ];
    const sentences = [
        { userId: 1, dateCreated: at(6) }, { userId: 1, dateCreated: at(4) },
        { userId: 2, dateCreated: at(6) }, { userId: 2, dateCreated: at(1) },
        { userId: 10, dateCreated: at(20, 1) }, { userId: 10, dateCreated: at(17) },
        { userId: 11, dateCreated: at(20, 2) },
        { userId: 12, dateCreated: at(20, 1) }, { userId: 12, dateCreated: at(20, 3) },
        { userId: 13, dateCreated: at(2, 1) },
    ];
    const { followUp, weeks } = nextEmailFrom({ emailed, cohort, sentences, now });
    assert.deepEqual(followUp, { 1: { sent: 2, brokeDownIn72h: 1 }, 0: { sent: 1, brokeDownIn72h: 0 } });
    assert.equal(weeks.length, 9);
    const old = weeks.find((w) => w.week === weekStartUtc(at(20)).toISOString().slice(0, 10));
    assert.deepEqual(old, { week: old.week, signups: 3, oneFirstDay: 2, cameBack: 1, complete: true });
    const current = weeks[weeks.length - 1];
    assert.equal(current.week, '2026-12-21');
    assert.equal(current.complete, false);
    assert.equal(current.oneFirstDay, 1);
});

test('event breakdown finds a rare event below the top of Umami\'s ranked list', async () => {
    const { buildEventBreakdown } = require('../controllers/admin/traffic');
    const saved = { fetch: global.fetch, key: process.env.UMAMI_API_KEY, url: process.env.UMAMI_URL };
    process.env.UMAMI_API_KEY = 'k';
    process.env.UMAMI_URL = 'https://umami.test';
    // 120 busy events, then a click that happened once. Umami ranks by count
    // and cuts the list at `limit`, as the real API does.
    const ranked = [...Array.from({ length: 120 }, (_, i) => ({ x: `busy_${i}`, y: 500 - i })), { x: 'workbook_card_click', y: 1 }];
    global.fetch = async (href) => {
        const q = Object.fromEntries(new URL(href).searchParams);
        const body = q.type === 'event' ? ranked.slice(0, Number(q.limit) || 10) : [];
        return { ok: true, status: 200, json: async () => body };
    };
    try {
        const from = new Date('2026-12-25T05:00:00Z');
        const out = await buildEventBreakdown({ event: 'workbook_card_click', from, to: new Date('2026-12-26T05:00:00Z') });
        assert.strictEqual(out.total, 1);
        const days = await buildEventBreakdown({ event: 'workbook_card_click', from, to: new Date('2026-12-27T05:00:00Z'), bucketHours: 24 });
        assert.deepStrictEqual(days.buckets.map((b) => b.count), [1, 1]);
    } finally {
        global.fetch = saved.fetch;
        for (const [k, v] of [['UMAMI_API_KEY', saved.key], ['UMAMI_URL', saved.url]]) {
            if (v === undefined) delete process.env[k]; else process.env[k] = v;
        }
    }
});

test('event breakdown fails when Umami fails, instead of answering 0', async () => {
    const { buildEventBreakdown } = require('../controllers/admin/traffic');
    const saved = { fetch: global.fetch, key: process.env.UMAMI_API_KEY, url: process.env.UMAMI_URL };
    process.env.UMAMI_API_KEY = 'k';
    process.env.UMAMI_URL = 'https://umami.test';
    let broken = 'event';
    global.fetch = async (href) => {
        const kind = href.includes('/event-data/') ? 'values' : 'event';
        if (kind === broken) return { ok: false, status: 500, json: async () => ({}) };
        return { ok: true, status: 200, json: async () => (kind === 'event' ? [{ x: 'signup', y: 3 }] : [{ value: 'google', total: 3 }]) };
    };
    const query = { event: 'signup', property: 'method', from: new Date('2026-12-24T00:00:00Z'), to: new Date('2027-01-03T00:00:00Z'), bucketHours: 24 };
    try {
        await assert.rejects(buildEventBreakdown(query), /returned 500/);
        broken = 'values';
        await assert.rejects(buildEventBreakdown(query), /returned 500/);
        broken = null;
        const out = await buildEventBreakdown(query);
        assert.strictEqual(out.buckets.length, 10); // more than one batch, in order
        assert.strictEqual(out.total, 30);
        assert.strictEqual(out.buckets[9].from.toISOString(), '2027-01-02T00:00:00.000Z');
    } finally {
        global.fetch = saved.fetch;
        for (const [k, v] of [['UMAMI_API_KEY', saved.key], ['UMAMI_URL', saved.url]]) {
            if (v === undefined) delete process.env[k]; else process.env[k] = v;
        }
    }
});

test('firstDay: sign-up-day habits split by whether the account came back in week 1', () => {
    const { firstDayFrom } = require('../controllers/admin/snapshot');
    const now = new Date('2026-12-28T12:00:00Z');
    const H = 60 * 60 * 1000;
    const D = 24 * H;
    // Sign-ups at 08:00 UTC, so day one runs 16 more hours
    const made = (daysAgo) => new Date(now.getTime() - daysAgo * D - 4 * H);
    const users = [
        // came back: 2 breakdowns and a saved word on day 0, a review 2 days later
        { userId: 1, dateCreated: made(10), googleId: 'g', onboarding: { state: 'done', morningEmail: true }, attribution: { utm_source: 'meta', landingPath: '/phrases/yeobo' } },
        // didn't: 3 breakdowns within 5 minutes, then nothing
        { userId: 2, dateCreated: made(10), attribution: { referrer: 'https://www.google.com/', landingPath: '/korean-sentence-analyzer' } },
        // first week not over, did nothing
        { userId: 3, dateCreated: made(3) },
        // made today: can't have come back yet, left out
        { userId: 4, dateCreated: new Date(now.getTime() - H) },
    ];
    const at = (u, ms) => new Date(users[u - 1].dateCreated.getTime() + ms);
    const out = firstDayFrom({
        users,
        sentences: [
            { userId: 1, dateCreated: at(1, -10 * 60000), originalLanguage: 'ko' }, // signed out, just before sign-up
            { userId: 1, dateCreated: at(1, 2 * H), originalLanguage: 'ko', fromImage: true },
            { userId: 2, dateCreated: at(2, 60000), originalLanguage: 'ja' },
            { userId: 2, dateCreated: at(2, 2 * 60000), originalLanguage: 'ja' },
            { userId: 2, dateCreated: at(2, 4 * 60000), originalLanguage: 'ja' },
            { userId: 2, dateCreated: at(2, 9 * D), originalLanguage: 'ja' }, // day 9: too late to count
        ],
        words: [{ userId: 1, dateSaved: at(1, 2 * H + 60000) }],
        reviews: [{ userId: 1, reviewHistory: [{ date: at(1, 2 * D + H) }] }],
        compose: [], speak: [], tutor: [{ userId: 1, dateCreated: at(1, 3 * H) }],
        now,
    });
    assert.strictEqual(out.all.users, 3);
    assert.strictEqual(out.all.cameBack, 1);
    assert.deepStrictEqual(out.all.comebackDay, { '2-3': 1 });
    assert.deepStrictEqual(out.all.comebackVia, { review: 1 });
    const t = out.all.byFirstDay;
    assert.deepStrictEqual(t.breakdowns, { 2: { users: 1, cameBack: 1 }, 3: { users: 1, cameBack: 0 }, 0: { users: 1, cameBack: 0 } });
    assert.deepStrictEqual(t.savedWords['1-2'], { users: 1, cameBack: 1 });
    assert.deepStrictEqual(t.sessions, { '2+': { users: 1, cameBack: 1 }, 1: { users: 1, cameBack: 0 }, 0: { users: 1, cameBack: 0 } });
    assert.deepStrictEqual(t.minutesActive['<5'], { users: 1, cameBack: 0 });
    assert.deepStrictEqual(t.minutesActive['20+'], { users: 1, cameBack: 1 });
    assert.deepStrictEqual(t.brokeDownBeforeSignup.yes, { users: 1, cameBack: 1 });
    assert.deepStrictEqual(t.photo.yes, { users: 1, cameBack: 1 });
    assert.deepStrictEqual(t.tutor.yes, { users: 1, cameBack: 1 });
    assert.deepStrictEqual(t.language, { ko: { users: 1, cameBack: 1 }, ja: { users: 1, cameBack: 0 }, none: { users: 1, cameBack: 0 } });
    assert.deepStrictEqual(t.source, { meta: { users: 1, cameBack: 1 }, google: { users: 1, cameBack: 0 }, unknown: { users: 1, cameBack: 0 } });
    assert.deepStrictEqual(t.landing, { phrases: { users: 1, cameBack: 1 }, analyzer: { users: 1, cameBack: 0 }, unknown: { users: 1, cameBack: 0 } });
    assert.deepStrictEqual(t.signup.google, { users: 1, cameBack: 1 });
    assert.deepStrictEqual(t.morningEmail.on, { users: 1, cameBack: 1 });
    // Only the two 10-day-old accounts have a whole first week in
    assert.strictEqual(out.fullWeek.users, 2);
    assert.strictEqual(out.fullWeek.cameBack, 1);
    // No ids or text anywhere in the output
    assert.ok(!/userId|"text"/.test(JSON.stringify(out)));

    // A return the next morning (within 24 hours, but a later UTC day) is not a day-one habit
    const late = { userId: 9, dateCreated: new Date('2026-12-20T22:00:00Z') };
    const next = firstDayFrom({
        users: [late],
        sentences: [
            { userId: 9, dateCreated: new Date('2026-12-20T22:05:00Z'), originalLanguage: 'ko' },
            { userId: 9, dateCreated: new Date('2026-12-21T09:00:00Z'), originalLanguage: 'ko' },
        ],
        words: [], reviews: [], compose: [], speak: [], tutor: [], now,
    });
    assert.strictEqual(next.all.cameBack, 1);
    assert.deepStrictEqual(next.all.byFirstDay.breakdowns, { 1: { users: 1, cameBack: 1 } });
    assert.deepStrictEqual(next.all.byFirstDay.sessions, { 1: { users: 1, cameBack: 1 } });
});

test('snapshot: first day tells a learner\'s own sentence from one of ours', () => {
    const { firstDayFrom } = require('../controllers/admin/snapshot');
    const { markCommon } = require('../utils/commonText');
    const day = (d, h) => new Date(Date.UTC(2026, 11, d, h));
    const rows = [
        { userId: 1, text: 'ours', dateCreated: day(10, 9) },
        { userId: 1, text: 'mine', dateCreated: day(12, 9) }, // back on day 2 with their own
        { userId: 2, text: 'ours', dateCreated: day(10, 9) },
        { userId: 2, text: 'ours', dateCreated: day(11, 9) }, // back on day 1 with ours again
        { userId: 3, text: 'mine twice', dateCreated: day(10, 9) },
    ];
    const marked = markCommon(rows, [
        { _id: { text: 'ours', userId: 1 }, n: 1 },
        { _id: { text: 'ours', userId: 2 }, n: 2 },
        { _id: { text: 'ours', userId: null }, n: 40 },
        { _id: { text: 'mine', userId: 1 }, n: 1 },
        { _id: { text: 'mine twice', userId: 3 }, n: 5 }, // their own repeats don't make it common
        { _id: { text: 'mine twice', userId: null }, n: 1 }, // nor does one signed-out try
    ]);
    assert.deepStrictEqual(marked.map((r) => r.common), [true, false, true, true, false]);
    assert.ok(marked.every((r) => !('text' in r)));
    const out = firstDayFrom({
        users: [1, 2, 3].map((userId) => ({ userId, dateCreated: day(10, 8) })),
        sentences: marked, words: [], reviews: [], compose: [], speak: [], tutor: [], now: day(28, 12),
    });
    assert.deepStrictEqual(out.all.byFirstDay.sentence, { common: { users: 2, cameBack: 2 }, own: { users: 1, cameBack: 0 } });
    assert.deepStrictEqual(out.all.comebackSentence, { own: 1, common: 1 });
});
