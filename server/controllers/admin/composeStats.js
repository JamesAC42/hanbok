// The admin Compose tab: who practices writing sentences, how far they get in
// a set, how well they score, what they get wrong, what they tap around it,
// and whether it leads anyone to pay. Answers come from compose_attempts, sets
// from compose_sets, everything else from compose_events.
const { getDb } = require('../../database');
const { createTtlCache } = require('../../lib/ttlCache');
const { EVENT_TYPES } = require('../../lib/composeEvents');
const { planFor, planTable } = require('../../compose/limits');

const DAY = 24 * 60 * 60 * 1000;
const RANGE_DAYS = [7, 30, 90, 365];
// A full set is 8 sentences; the drop-off chart shows how many sets got that far.
const SET_STEPS = 8;
const PLANS = ['Free', 'Basic', 'Plus'];
const SCORE_BANDS = [
    { key: '95-100', min: 95 },
    { key: '80-94', min: 80 },
    { key: '60-79', min: 60 },
    { key: '40-59', min: 40 },
    { key: '0-39', min: 0 },
];

const parseDays = (value) => {
    const days = parseInt(value, 10);
    return RANGE_DAYS.includes(days) ? days : 30;
};

const parseTimeZone = (value) => {
    if (typeof value !== 'string' || !value || value.length > 64) return 'UTC';
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: value });
        return value;
    } catch {
        return 'UTC';
    }
};

const dayFormat = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });

const listDays = (from, to, tz) => {
    const format = dayFormat(tz);
    const keys = new Set();
    for (let t = from.getTime(); t < to.getTime(); t += DAY / 2) keys.add(format.format(new Date(t)));
    keys.add(format.format(new Date(to.getTime() - 1)));
    return [...keys];
};

const rate = (part, whole) => (whole ? part / whole : null);
const avg = (list, f) => (list.length ? list.reduce((n, x) => n + f(x), 0) / list.length : null);
const scoreOf = (a) => (Number.isFinite(a.result?.score) ? a.result.score : null);
const percentile = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : null);
const countList = (map) => [...map.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
const bump = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by);

// Counts and people per event type, for one group of types.
const eventTable = (events, group) => {
    const rows = new Map();
    for (const e of events) {
        if (EVENT_TYPES[e.type] !== group) continue;
        if (!rows.has(e.type)) rows.set(e.type, { key: e.type, uses: 0, people: new Set() });
        const row = rows.get(e.type);
        row.uses += 1;
        row.people.add(e.userId ?? `v:${e.visitorId || 'anon'}`);
    }
    return [...rows.values()].map((r) => ({ key: r.key, uses: r.uses, people: r.people.size })).sort((a, b) => b.uses - a.uses);
};

const countByMeta = (events, type, field) => {
    const map = new Map();
    for (const e of events) if (e.type === type) bump(map, String(e.meta?.[field] ?? 'other'));
    return countList(map);
};

// Each place Compose is offered (the sidebar, the link after a breakdown, the home
// card, the one-time popup): how many people saw it and how many pressed it. Places
// that are always on screen log no views, so theirs stay null.
const entryPoints = (events) => {
    const rows = new Map();
    const row = (key) => {
        if (!rows.has(key)) rows.set(key, { key, views: 0, viewers: new Set(), clicks: 0, clickers: new Set() });
        return rows.get(key);
    };
    const who = (e) => e.userId ?? `v:${e.visitorId || 'anon'}`;
    for (const e of events) {
        if (e.type === 'promo_view' || e.type === 'announcement_view') {
            const r = row(e.type === 'announcement_view' ? 'announcement' : String(e.meta?.where ?? 'other'));
            r.views += 1;
            r.viewers.add(who(e));
        } else if (e.type === 'promo_click') {
            const r = row(String(e.meta?.where ?? 'other'));
            r.clicks += 1;
            r.clickers.add(who(e));
        }
    }
    return [...rows.values()].map((r) => ({
        key: r.key,
        views: r.views || null,
        viewers: r.views ? r.viewers.size : null,
        clicks: r.clicks,
        clickers: r.clickers.size,
    })).sort((a, b) => b.clickers - a.clickers || (b.viewers || 0) - (a.viewers || 0));
};

// Answers grouped by one field: how many, by how many people, and how well.
const groupAnswers = (answers, keyOf) => {
    const groups = new Map();
    for (const a of answers) {
        const key = keyOf(a) ?? 'unknown';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(a);
    }
    return [...groups.entries()].map(([key, list]) => {
        const scored = list.filter((a) => scoreOf(a) !== null);
        return {
            key: String(key),
            answers: list.length,
            people: new Set(list.map((a) => a.userId)).size,
            avgScore: avg(scored, scoreOf),
            cleanRate: rate(scored.filter((a) => scoreOf(a) >= 95).length, scored.length),
        };
    }).sort((a, b) => b.answers - a.answers);
};

// One set with what happened in it, worked out from its answers and reveals.
const setFacts = (set, answers, reveals) => {
    const byPrompt = new Map();
    for (const a of answers) byPrompt.set(a.promptId, a); // answers arrive oldest first, so the last try wins
    const lastScores = [...byPrompt.values()].map(scoreOf).filter((s) => s !== null);
    const answered = byPrompt.size;
    const done = Math.min(set.size || 0, answered + reveals) || answered;
    const complete = (set.size || 0) > 0 && done >= set.size;
    const ended = complete ? 'finished'
        : set.status === 'active' ? 'left open'
            : set.endedBy === 'new_set' ? 'started a new set instead'
                : 'ended early';
    return { ...set, answered, reveals, done, complete, ended, avgScore: avg(lastScores, (s) => s), startedAt: set.startedAt || set.createdAt };
};

// Everything the tab shows, from rows already loaded. Pure, so the tests can
// feed it rows directly. `answers` must be sorted oldest first.
const summarizeCompose = ({ answers, prevAnswers = [], sets: rawSets, prevSets = [], unusedReady = 0, events, users = [], firstTier = new Map(), from, to, tz = 'UTC' }) => {
    const fmtDay = dayFormat(tz);
    const people = (list) => new Set(list.map((x) => x.userId));
    const userInfo = new Map(users.map((u) => [u.userId, u]));
    const nameOf = (id) => userInfo.get(id)?.name || `User ${id}`;

    const answersBySet = new Map();
    for (const a of answers) {
        if (!answersBySet.has(a.setId)) answersBySet.set(a.setId, []);
        answersBySet.get(a.setId).push(a);
    }
    const revealsBySet = new Map();
    for (const e of events) if (e.type === 'reveal' && e.setId) bump(revealsBySet, e.setId);
    const sets = rawSets.map((s) => setFacts(s, answersBySet.get(s.setId) || [], revealsBySet.get(s.setId) || 0));

    const writers = people(answers);
    const scored = answers.filter((a) => scoreOf(a) !== null);
    const prevScored = prevAnswers.filter((a) => scoreOf(a) !== null);
    const finished = sets.filter((s) => s.complete);

    // Days each person practiced, to find who came back.
    const daysByUser = new Map();
    for (const a of answers) {
        if (!daysByUser.has(a.userId)) daysByUser.set(a.userId, new Set());
        daysByUser.get(a.userId).add(fmtDay.format(new Date(a.createdAt)));
    }
    const returning = [...daysByUser.values()].filter((d) => d.size >= 2).length;

    const tiles = {
        writers: { value: writers.size, prev: people(prevAnswers).size },
        sets: { value: sets.length, prev: prevSets.length },
        answers: { value: answers.length, prev: prevAnswers.length },
        avgScore: { value: avg(scored, scoreOf), prev: avg(prevScored, scoreOf) },
        finishRate: rate(finished.length, sets.length),
        avgDone: avg(sets, (s) => s.done),
        returning,
        voiceShare: rate(answers.filter((a) => a.input === 'voice').length, answers.length),
    };

    // The path from opening Compose to coming back, in signed-in people.
    const eventUsers = (types) => new Set(events.filter((e) => types.includes(e.type) && e.userId).map((e) => e.userId));
    const saw = eventUsers(['page_view']);
    for (const id of people(sets)) saw.add(id);
    for (const id of writers) saw.add(id);
    const setsByUser = new Map();
    for (const s of sets) bump(setsByUser, s.userId);
    const funnel = [
        { key: 'saw', label: 'Opened Compose', people: saw.size },
        { key: 'started', label: 'Started a set', people: new Set([...people(sets), ...writers]).size },
        { key: 'answered', label: 'Got an answer graded', people: writers.size },
        { key: 'finished', label: 'Finished a set', people: people(finished).size },
        { key: 'second', label: 'Started a second set', people: [...setsByUser.values()].filter((n) => n >= 2).length },
        { key: 'returned', label: 'Came back another day', people: returning },
    ];
    const anonVisitors = new Set(events.filter((e) => e.type === 'page_view' && !e.userId && e.visitorId).map((e) => e.visitorId)).size;

    const days = listDays(from, to, tz);
    const byDay = new Map(days.map((d) => [d, { key: d, answers: 0, sets: 0, writers: new Set() }]));
    for (const a of answers) {
        const row = byDay.get(fmtDay.format(new Date(a.createdAt)));
        if (!row) continue;
        row.answers += 1;
        row.writers.add(a.userId);
    }
    for (const s of sets) {
        const row = byDay.get(fmtDay.format(new Date(s.startedAt)));
        if (row) row.sets += 1;
    }
    const daily = [...byDay.values()].map((r) => ({ key: r.key, answers: r.answers, sets: r.sets, writers: r.writers.size }));

    // How far sets get: sets that reached at least N sentences done.
    const dropOff = Array.from({ length: SET_STEPS }, (_, i) => ({ key: String(i + 1), sets: sets.filter((s) => s.done >= i + 1).length }));
    const endings = new Map();
    for (const s of sets) bump(endings, s.ended);

    // Scores and mistakes.
    const bands = SCORE_BANDS.map((b, i) => ({
        key: b.key,
        count: scored.filter((a) => scoreOf(a) >= b.min && (i === 0 || scoreOf(a) < SCORE_BANDS[i - 1].min)).length,
    }));
    const verdicts = new Map();
    const errorTypes = new Map();
    let mistakes = 0;
    for (const a of answers) {
        if (a.result?.verdict) bump(verdicts, a.result.verdict);
        for (const e of a.result?.errors || []) {
            if (e.severity && e.severity !== 'error') continue;
            bump(errorTypes, e.type || 'other');
            mistakes += 1;
        }
    }

    // Money: who pays among people practicing, and who upgraded after starting free.
    const tierOf = new Map(users.map((u) => [u.userId, u.tier || 0]));
    const paidWriters = [...writers].filter((id) => (tierOf.get(id) || 0) > 0).length;
    const upgraded = [...writers].filter((id) => firstTier.get(id) === 0 && (tierOf.get(id) || 0) > 0).length;
    const limitPeople = new Set(events.filter((e) => e.type === 'limit_hit' && e.userId).map((e) => e.userId));
    // Free accounts: how much of their allowance they use. An answer counts as free if the plan was free when it was graded.
    const freeCounts = new Map();
    for (const a of answers) if (!(a.tier > 0)) bump(freeCounts, a.userId);
    const freeSorted = [...freeCounts.values()].sort((x, y) => x - y);
    const freeLimit = planFor(0).checks;

    // Speed and failures.
    const graded = answers.filter((a) => a.model && a.model !== 'exact' && Number.isFinite(a.ms));
    const gradeMs = graded.map((a) => a.ms).sort((x, y) => x - y);
    const models = new Map();
    for (const a of answers) bump(models, a.model || 'unknown');
    const firstMs = (ready) => events
        .filter((e) => e.type === 'first_sentence' && Number.isFinite(e.meta?.ms) && !!e.meta?.ready === ready)
        .map((e) => e.meta.ms).sort((x, y) => x - y);
    const written = firstMs(false);
    const instant = firstMs(true);

    // People, most answers first.
    const answersByUser = new Map();
    for (const a of answers) {
        if (!answersByUser.has(a.userId)) answersByUser.set(a.userId, []);
        answersByUser.get(a.userId).push(a);
    }
    const topWriters = [...answersByUser.entries()].map(([userId, list]) => {
        const u = userInfo.get(userId) || {};
        const own = list.filter((a) => scoreOf(a) !== null);
        return {
            userId,
            name: u.name || `User ${userId}`,
            email: u.email || '',
            tier: u.tier || 0,
            answers: list.length,
            sets: setsByUser.get(userId) || 0,
            finished: finished.filter((s) => s.userId === userId).length,
            avgScore: avg(own, scoreOf),
            voice: list.filter((a) => a.input === 'voice').length,
            days: daysByUser.get(userId)?.size || 0,
            last: list[list.length - 1].createdAt,
        };
    }).sort((a, b) => b.answers - a.answers).slice(0, 25);

    const recentSets = [...sets].sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt)).slice(0, 30).map((s) => ({
        setId: s.setId,
        userId: s.userId,
        name: nameOf(s.userId),
        tier: tierOf.get(s.userId) || 0,
        startedAt: s.startedAt,
        language: s.language,
        level: s.level,
        source: s.source,
        size: s.size || 0,
        answered: s.answered,
        reveals: s.reveals,
        avgScore: s.avgScore,
        ended: s.ended,
    }));

    const answerRow = (a) => ({
        attemptId: a.attemptId,
        userId: a.userId,
        name: nameOf(a.userId),
        at: a.createdAt,
        language: a.language,
        level: a.level,
        input: a.input,
        native: a.native,
        answer: a.answer,
        natural: a.result?.natural || '',
        score: scoreOf(a),
        verdict: a.result?.verdict || '',
        errors: [...new Set((a.result?.errors || []).filter((e) => !e.severity || e.severity === 'error').map((e) => e.type || 'other'))],
        model: a.model || '',
        ms: a.ms || null,
        tryNumber: a.tryNumber || 1,
    });
    const newestFirst = [...answers].reverse();

    return {
        tiles,
        funnel,
        anonVisitors,
        signupClicks: events.filter((e) => e.type === 'signup_click').length,
        daily,
        dropOff,
        endings: countList(endings),
        scores: {
            bands,
            verdicts: countList(verdicts),
            errorTypes: countList(errorTypes),
            mistakes,
            mistakesPerAnswer: rate(mistakes, answers.length),
        },
        splits: {
            level: groupAnswers(answers, (a) => a.level),
            source: groupAnswers(answers, (a) => a.source),
            language: groupAnswers(answers, (a) => a.language),
            input: groupAnswers(answers, (a) => a.input),
            plan: groupAnswers(answers, (a) => PLANS[a.tier || 0]),
        },
        habits: {
            retries: answers.filter((a) => (a.tryNumber || 1) > 1).length,
            reveals: events.filter((e) => e.type === 'reveal').length,
            dictations: events.filter((e) => e.type === 'dictation').length,
            audioPlays: events.filter((e) => e.type === 'audio_play').length,
            exactMatches: answers.filter((a) => a.model === 'exact').length,
        },
        why: {
            events: eventTable(events, 'why'),
            tries: countByMeta(events, 'why_try', 'pick'),
            firstVisits: events.filter((e) => e.type === 'page_view' && e.meta?.first).length,
        },
        setup: eventTable(events, 'setup'),
        practice: eventTable(events, 'practice'),
        after: eventTable(events, 'after'),
        found: {
            events: eventTable(events, 'page'),
            from: countByMeta(events, 'page_view', 'from'),
            promoWhere: countByMeta(events, 'promo_click', 'where'),
            entry: entryPoints(events),
        },
        money: {
            paidWriters,
            upgradedAfterPracticing: upgraded,
            limitHits: events.filter((e) => e.type === 'limit_hit').length,
            limitPeople: limitPeople.size,
            limitViews: events.filter((e) => e.type === 'limit_view').length,
            upgradeClicks: events.filter((e) => e.type === 'upgrade_click').length,
            upgradeWhere: countByMeta(events, 'upgrade_click', 'where'),
            free: {
                limit: freeLimit,
                people: freeSorted.length,
                answers: freeSorted.reduce((n, x) => n + x, 0),
                medianAnswers: percentile(freeSorted, 0.5),
                usedFullAllowance: freeSorted.filter((n) => n >= freeLimit).length,
            },
        },
        health: {
            gradeMedianMs: percentile(gradeMs, 0.5),
            gradeP90Ms: percentile(gradeMs, 0.9),
            models: countList(models),
            gradeFailed: events.filter((e) => e.type === 'grade_failed').length,
            setFailed: countByMeta(events, 'set_failed', 'reason'),
            dictationFailed: events.filter((e) => e.type === 'dictation_failed').length,
            micDenied: events.filter((e) => e.type === 'mic_denied').length,
            micStarts: events.filter((e) => e.type === 'mic_start').length,
            micEmpty: events.filter((e) => e.type === 'mic_failed' && e.meta?.reason === 'empty').length,
            firstSentenceMedianMs: percentile(written, 0.5),
            firstSentenceP90Ms: percentile(written, 0.9),
            startsWritten: written.length,
            startsInstant: instant.length,
            unusedReady,
        },
        topWriters,
        recentSets,
        recentAnswers: newestFirst.slice(0, 40).map(answerRow),
        lowAnswers: newestFirst.filter((a) => scoreOf(a) !== null && scoreOf(a) < 60).slice(0, 20).map(answerRow),
    };
};

const ANSWER_PROJECTION = {
    _id: 0, attemptId: 1, userId: 1, tier: 1, setId: 1, promptId: 1, language: 1, level: 1, source: 1, input: 1,
    native: 1, answer: 1, model: 1, ms: 1, tryNumber: 1, createdAt: 1,
    'result.score': 1, 'result.verdict': 1, 'result.natural': 1, 'result.errors.type': 1, 'result.errors.severity': 1,
};
const SET_PROJECTION = { _id: 0, setId: 1, userId: 1, language: 1, level: 1, source: 1, status: 1, size: 1, startedAt: 1, createdAt: 1, finishedAt: 1, endedBy: 1 };
const STARTED = { status: { $in: ['active', 'done'] }, size: { $gt: 0 } };

const buildCompose = async (db, { days, tz }) => {
    const to = new Date();
    const from = new Date(to.getTime() - days * DAY);
    const prevFrom = new Date(from.getTime() - days * DAY);
    const attempts = db.collection('compose_attempts');
    const setsCol = db.collection('compose_sets');
    const [answers, prevAnswers, sets, prevSets, unusedReady, events] = await Promise.all([
        attempts.find({ createdAt: { $gte: from, $lt: to } }, { projection: ANSWER_PROJECTION }).sort({ createdAt: 1 }).limit(100000).toArray(),
        attempts.find({ createdAt: { $gte: prevFrom, $lt: from } }, { projection: { _id: 0, userId: 1, 'result.score': 1 } }).limit(100000).toArray(),
        setsCol.find({ createdAt: { $gte: from, $lt: to }, ...STARTED }, { projection: SET_PROJECTION }).limit(50000).toArray(),
        setsCol.find({ createdAt: { $gte: prevFrom, $lt: from }, ...STARTED }, { projection: { _id: 0, userId: 1 } }).limit(50000).toArray(),
        setsCol.countDocuments({ createdAt: { $gte: from, $lt: to }, status: 'ready' }),
        db.collection('compose_events').find({ at: { $gte: from, $lt: to } }, { projection: { _id: 0 } }).limit(200000).toArray(),
    ]);
    const userIds = [...new Set([...answers.map((a) => a.userId), ...sets.map((s) => s.userId)])];
    const [users, firsts] = await Promise.all([
        db.collection('users').find({ userId: { $in: userIds } }, { projection: { _id: 0, userId: 1, name: 1, email: 1, tier: 1 } }).toArray(),
        attempts.aggregate([
            { $match: { userId: { $in: userIds } } },
            { $sort: { createdAt: 1 } },
            { $group: { _id: '$userId', tier: { $first: '$tier' } } },
        ]).toArray(),
    ]);
    const firstTier = new Map(firsts.map((r) => [r._id, r.tier || 0]));
    return summarizeCompose({ answers, prevAnswers, sets, prevSets, unusedReady, events, users, firstTier, from, to, tz });
};

const cache = createTtlCache(5 * 60 * 1000);

const getComposeStats = async (req, res) => {
    try {
        const days = parseDays(req.query.days);
        const tz = parseTimeZone(req.query.tz);
        const { value, cachedAt } = await cache.get(`${days}:${tz}`, () => buildCompose(getDb(), { days, tz }), { fresh: req.query.fresh === '1' });
        res.json({ success: true, cachedAt: new Date(cachedAt), days, ...value });
    } catch (error) {
        console.error('Admin compose stats failed:', error);
        res.status(500).json({ success: false, error: 'Failed to load Compose stats' });
    }
};

// The few Compose numbers the daily growth snapshot keeps: enough to tell
// whether people use it, whether free accounts run into the limit, and
// whether that leads to upgrades. No names or emails.
const snapshotFrom = (c) => ({
    writers: c.tiles.writers.value,
    sets: c.tiles.sets.value,
    answers: c.tiles.answers.value,
    finishRate: c.tiles.finishRate,
    avgScore: c.tiles.avgScore.value,
    returning: c.tiles.returning,
    funnel: c.funnel.map((f) => ({ key: f.key, people: f.people })),
    byPlan: c.splits.plan.map((r) => ({ plan: r.key, people: r.people, answers: r.answers })),
    free: c.money.free,
    // How far sets get: sets with at least N sentences done, N from 1. The step from 1 to 2 is where most stop.
    dropOff: c.dropOff,
    endings: c.endings,
    // Continue presses on a result, against the answers that could have led to one.
    nextClicks: c.practice.find((r) => r.key === 'next_click') || { key: 'next_click', uses: 0, people: 0 },
    // Where people meet Compose: seen and pressed, per entry point.
    entry: c.found.entry,
    arrivedFrom: c.found.from,
    // Start presses against sets that failed to write, so a broken Start shows up here.
    problems: {
        startClicks: (c.setup.find((r) => r.key === 'start_click') || {}).uses || 0,
        setFailed: c.health.setFailed,
        gradeFailed: c.health.gradeFailed,
        // The median covers sets written on the spot. A set written ahead opens at once and is counted in startsInstant.
        firstSentenceMedianMs: c.health.firstSentenceMedianMs,
        startsWritten: c.health.startsWritten,
        startsInstant: c.health.startsInstant,
        // Saying an answer out loud: presses of the mic against what came back.
        mic: { starts: c.health.micStarts, heard: c.habits.dictations, empty: c.health.micEmpty, failed: c.health.dictationFailed, blocked: c.health.micDenied },
    },
    limitHits: c.money.limitHits,
    limitPeople: c.money.limitPeople,
    limitViews: c.money.limitViews,
    upgradeClicks: c.money.upgradeClicks,
    paidWriters: c.money.paidWriters,
    upgradedAfterPracticing: c.money.upgradedAfterPracticing,
});

module.exports = { getComposeStats, summarizeCompose, buildCompose, snapshotFrom, planTable };
