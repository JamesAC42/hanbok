// What the site's own AI calls cost, for the admin Money tab and the metrics
// snapshot. Reads the hourly counts written by lib/aiUsage.js. Dollars are list
// prices times counted tokens, so they are an estimate, not the invoice.
const { getDb } = require('../../database');
const { createTtlCache } = require('../../lib/ttlCache');
const { parseDays, parseTimeZone, listDays } = require('./stats');

const DAY = 24 * 60 * 60 * 1000;

const FEATURES = {
    breakdown: 'Sentence breakdowns',
    sentenceMap: 'Sentence maps',
    registers: 'Formal and casual versions',
    grammarDepth: 'Grammar details',
    wordRelations: 'Related words',
    translate: 'How do I say',
    photoText: 'Text from photos',
    japaneseReading: 'Japanese readings',
    extendedText: 'Long texts',
    lyrics: 'Song lyrics',
    grammar: 'Grammar practice',
    grammarLesson: 'Grammar lessons',
    tutor: 'Horangi tutor',
    composeSentences: 'Compose sentences',
    composeGrade: 'Compose grading',
    speakCaptions: 'Speak captions',
    speakCoach: 'Speak coach',
    other: 'Other',
};

const SUMS = ['calls', 'input', 'cached', 'output', 'costUsd', 'unpriced'];
const empty = () => Object.fromEntries(SUMS.map((k) => [k, 0]));
const add = (into, row) => { for (const k of SUMS) into[k] += row[k] || 0; return into; };
const cents = (n) => Math.round(n * 10000) / 10000;
const tidy = (sums) => ({ ...sums, costUsd: cents(sums.costUsd) });

// rows: ai_usage_hours from the start of the previous period. since: the first
// hour ever counted.
const summarizeAiCosts = (rows, { from, to, tz = 'UTC', since = null }) => {
    const dayOf = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
    const days = new Map(listDays(from, to, tz).map((d) => [d, empty()]));
    const total = empty();
    const previous = empty();
    const features = new Map();
    for (const row of rows) {
        if (row.hour >= to) continue;
        if (row.hour < from) { add(previous, row); continue; }
        add(total, row);
        const day = days.get(dayOf.format(row.hour));
        if (day) add(day, row);
        const key = FEATURES[row.feature] ? row.feature : 'other';
        if (!features.has(key)) features.set(key, { key, label: FEATURES[key], ...empty(), models: new Set() });
        const feature = add(features.get(key), row);
        feature.models.add(row.model);
    }
    // Nothing to compare with until the whole previous period was counted.
    const length = to.getTime() - from.getTime();
    const comparable = since && since.getTime() <= from.getTime() - length;
    const countedDays = since ? (to.getTime() - Math.max(from.getTime(), since.getTime())) / DAY : 0;
    return {
        since,
        total: tidy(total),
        previousUsd: comparable ? cents(previous.costUsd) : null,
        todayUsd: cents(days.get(dayOf.format(new Date(to.getTime() - 1)))?.costUsd || 0),
        // Under a day of counting says nothing about a month.
        perMonthUsd: countedDays >= 1 ? cents(total.costUsd / countedDays * 30) : null,
        daily: [...days].map(([date, sums]) => ({ date, calls: sums.calls, costUsd: cents(sums.costUsd) })),
        features: [...features.values()]
            .map((f) => ({ ...tidy(f), models: [...f.models].sort() }))
            .sort((a, b) => b.costUsd - a.costUsd || b.calls - a.calls),
    };
};

const buildAiCosts = async (db, { days, tz, now = new Date() }) => {
    const from = new Date(now.getTime() - days * DAY);
    const collection = db.collection('ai_usage_hours');
    const [rows, first] = await Promise.all([
        collection.find({ hour: { $gte: new Date(from.getTime() - days * DAY) } }).toArray(),
        collection.find({}).sort({ hour: 1 }).limit(1).toArray(),
    ]);
    return summarizeAiCosts(rows, { from, to: now, tz, since: first[0]?.hour || null });
};

const cache = createTtlCache(60 * 1000);

const getAiCosts = async (req, res) => {
    try {
        const days = parseDays(req.query.days);
        const tz = parseTimeZone(req.query.tz);
        const { value, cachedAt } = await cache.get(`${days}:${tz}`, () => buildAiCosts(getDb(), { days, tz }), { fresh: req.query.fresh === '1' });
        res.json({ success: true, cachedAt: new Date(cachedAt), ...value });
    } catch (error) {
        console.error('AI costs failed:', error);
        res.status(500).json({ success: false, error: 'Could not load AI costs' });
    }
};

module.exports = { getAiCosts, buildAiCosts, summarizeAiCosts, FEATURES };
