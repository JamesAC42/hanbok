const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
process.env.GEMINI_API_KEY = 'test-key';
process.env.OPENAI_API_KEY = 'test-key';

const { recordAiUsage, tokensFrom, costOf } = require('../lib/aiUsage');
const { priceFor } = require('../lib/aiPrices');
const { summarizeAiCosts, FEATURES } = require('../controllers/admin/aiCosts');
const { parseFlags } = require('../lib/flags');

const fakeDb = () => {
    const writes = [];
    return { writes, collection: (name) => ({ updateOne: async (...args) => { writes.push([name, ...args]); } }) };
};

test('tokensFrom reads Gemini, OpenAI Chat and OpenAI Responses usage', () => {
    assert.deepEqual(
        tokensFrom({ promptTokenCount: 5900, cachedContentTokenCount: 4096, candidatesTokenCount: 1500, thoughtsTokenCount: 200, totalTokenCount: 7600 }),
        { input: 5900, cached: 4096, written: 0, output: 1700 },
    );
    assert.deepEqual(
        tokensFrom({ prompt_tokens: 3000, completion_tokens: 400, prompt_tokens_details: { cached_tokens: 1024, cache_write_tokens: 1500 } }),
        { input: 3000, cached: 1024, written: 1500, output: 400 },
    );
    assert.deepEqual(
        tokensFrom({ input_tokens: 900, output_tokens: 300, input_tokens_details: { cached_tokens: 0 } }),
        { input: 900, cached: 0, written: 0, output: 300 },
    );
    for (const nothing of [null, undefined, {}, 'x']) assert.equal(tokensFrom(nothing), null);
});

test('costOf uses list prices, the cache discount and the write price', () => {
    const breakdown = { input: 5900, cached: 0, written: 0, output: 1700 };
    assert.ok(Math.abs(costOf('gemini-4-helium', breakdown) - 0.0216) < 1e-9);
    // 4,096 of the 5,900 input tokens at the 95% discount.
    assert.ok(Math.abs(costOf('gemini-4-helium', { ...breakdown, cached: 4096 }) - 0.0157632) < 1e-9);
    assert.ok(Math.abs(costOf('gpt-6.2-sol', { input: 2000, cached: 0, written: 2000, output: 0 }) - 0.005) < 1e-9);
    assert.equal(costOf('some-new-model', breakdown), null);
});

test('prices follow aliases, dated versions and dated price changes', () => {
    assert.deepEqual(priceFor('gpt-4.1-2025-04-14'), priceFor('gpt-4.1'));
    assert.deepEqual(priceFor('gemini-flash-lite-latest'), priceFor('gemini-3.5-flash-lite'));
    assert.equal(priceFor('gemini-3.8-flash', '2026-12-31T12:00:00Z').input, 0.75);
    assert.equal(priceFor('gemini-3.8-flash', '2027-01-01T12:00:00Z').input, 1.5);
});

test('every model the server is set to use has a price', () => {
    const models = [
        ...['production', 'staging'].flatMap((target) => {
            const flags = parseFlags(fs.readFileSync(path.join(__dirname, '..', 'config', `flags.${target}.env`), 'utf8'));
            return [flags.GEMINI_ANALYSIS_MODEL, flags.TUTOR_MODEL];
        }),
        require('../llm/gemini').LYRIC_ANALYSIS_MODEL,
        require('../grammar/llm').LESSON_MODEL,
        require('../llm/tutorModel').DEFAULT_MODEL,
        require('../speak/coach').COACH_MODEL,
        require('../speak/coach').RECAP_MODEL,
        ...['GRADE_MODEL', 'FALLBACK_MODEL', 'PROMPT_MODEL'].map((k) => require('../compose/llm')[k]),
        'gemini-flash-lite-latest', 'gemini-3.1-flash-lite',
        require('../llm/openaiModels').FAST_MODEL, require('../llm/openaiModels').CAREFUL_MODEL,
    ];
    for (const model of models) assert.ok(priceFor(model), `${model} needs a price in lib/aiPrices.js`);
});

test('recordAiUsage adds to one row per hour, feature and model, with nothing about the person', async () => {
    const db = fakeDb();
    const at = new Date('2026-12-30T14:37:05Z');
    assert.equal(await recordAiUsage('breakdown', 'gemini-4-helium', { promptTokenCount: 1000, candidatesTokenCount: 100 }, { db, at }), true);
    const [name, filter, update, options] = db.writes[0];
    assert.equal(name, 'ai_usage_hours');
    assert.deepEqual(filter, { _id: '2026-12-30T14|breakdown|gemini-4-helium' });
    assert.deepEqual(update.$setOnInsert, { hour: new Date('2026-12-30T14:00:00Z'), feature: 'breakdown', model: 'gemini-4-helium' });
    assert.deepEqual(update.$inc, { calls: 1, input: 1000, cached: 0, written: 0, output: 100, costUsd: 0.00225, unpriced: 0 });
    assert.deepEqual(options, { upsert: true });
});

test('recordAiUsage counts a model without a price and never throws', async (t) => {
    const db = fakeDb();
    await recordAiUsage('tutor', 'some-new-model', { prompt_tokens: 10, completion_tokens: 5 }, { db });
    assert.equal(db.writes[0][2].$inc.unpriced, 1);
    assert.equal(db.writes[0][2].$inc.costUsd, 0);
    assert.equal(await recordAiUsage('tutor', 'gpt-4.1', undefined, { db }), false);
    t.mock.method(console, 'error', () => {});
    const broken = { collection: () => { throw new Error('down'); } };
    assert.equal(await recordAiUsage('tutor', 'gpt-4.1', { prompt_tokens: 1, completion_tokens: 1 }, { db: broken }), false);
});

test('a streamed breakdown is counted once from its last chunk, a cut-off one too', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const db = fakeDb();
    t.mock.method(require('../database'), 'getDb', () => db);
    const chunk = (text, usage) => `data: ${JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text }] } }], usageMetadata: usage })}\r\n\r\n`;
    t.mock.method(globalThis, 'fetch', async () => new Response(
        chunk('{"isValid":', { promptTokenCount: 5900, candidatesTokenCount: 5 })
        + chunk('true}', { promptTokenCount: 5900, cachedContentTokenCount: 4096, candidatesTokenCount: 9, thoughtsTokenCount: 40 }),
        { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    ));
    const { prompt_gemini_analysis, ANALYSIS_MODEL } = require('../llm/gemini');
    const seen = [];
    assert.equal(await prompt_gemini_analysis('test prompt', { onText: (raw) => seen.push(raw) }), '{"isValid":true}');
    assert.deepEqual(seen, ['{"isValid":', '{"isValid":true}']);
    assert.equal(db.writes.length, 1);
    assert.ok(db.writes[0][1]._id.endsWith(`|breakdown|${ANALYSIS_MODEL}`));
    const { input, cached, output } = db.writes[0][2].$inc;
    assert.deepEqual({ input, cached, output }, { input: 5900, cached: 4096, output: 49 });
});

test('summarizeAiCosts totals the period by day and feature', () => {
    const row = (hour, feature, fields) => ({
        hour: new Date(hour), feature, model: 'gemini-4-helium', calls: 1, input: 1000, cached: 0, output: 100, costUsd: 0.5, unpriced: 0, ...fields,
    });
    const from = new Date('2026-12-23T12:00:00Z');
    const to = new Date('2026-12-30T12:00:00Z');
    const rows = [
        row('2026-12-20T10:00:00Z', 'breakdown', { costUsd: 2 }),
        row('2026-12-29T03:00:00Z', 'breakdown', { costUsd: 1, calls: 10, cached: 500 }),
        row('2026-12-30T11:00:00Z', 'breakdown'),
        row('2026-12-30T11:00:00Z', 'tutor', { model: 'gpt-6.2-sol', costUsd: 3 }),
        row('2026-12-30T11:00:00Z', 'something-new', { costUsd: 0, unpriced: 1 }),
    ];
    const s = summarizeAiCosts(rows, { from, to, tz: 'America/New_York', since: new Date('2026-12-01T00:00:00Z') });
    assert.equal(s.total.costUsd, 4.5);
    assert.equal(s.total.unpriced, 1);
    assert.equal(s.previousUsd, 2);
    assert.equal(s.todayUsd, 3.5);
    assert.equal(s.perMonthUsd, 19.2857);
    // 03:00 UTC on the 29th is still the 28th in New York.
    assert.equal(s.daily.find((d) => d.date === '2026-12-28').costUsd, 1);
    assert.deepEqual(s.features.map((f) => [f.key, f.costUsd, f.calls]), [['tutor', 3, 1], ['breakdown', 1.5, 11], ['other', 0, 1]]);
    assert.equal(s.features[1].label, FEATURES.breakdown);

    // Counting began an hour ago: no comparison and no monthly guess yet.
    const early = summarizeAiCosts(rows.slice(2), { from, to, tz: 'UTC', since: new Date('2026-12-30T11:00:00Z') });
    assert.equal(early.previousUsd, null);
    assert.equal(early.perMonthUsd, null);
});

test('every feature name the code records has a label', () => {
    const root = path.join(__dirname, '..');
    const used = new Set();
    for (const dir of ['llm', 'grammar', 'compose', 'speak', 'controllers', 'jobs', 'utils', 'lib']) {
        for (const file of fs.readdirSync(path.join(root, dir), { recursive: true })) {
            if (!String(file).endsWith('.js')) continue;
            const code = fs.readFileSync(path.join(root, dir, String(file)), 'utf8');
            for (const [, a, b] of code.matchAll(/recordAiUsage\('(\w+)'|\bfeature(?::| =) '([a-zA-Z]+)'/g)) used.add(a || b);
        }
    }
    assert.ok(used.has('breakdown') && used.has('speakCoach'));
    for (const name of used) assert.ok(FEATURES[name], `${name} needs a label in controllers/admin/aiCosts.js`);
});

test("breakdowns don't pay to be saved in Google's cache, and older models keep their request as it was", () => {
    const { cacheSettings } = require('../llm/gemini');
    assert.deepEqual(cacheSettings('gemini-4-helium'), { cacheControl: { mode: 'off' } });
    assert.deepEqual(cacheSettings('gemini-helium'), { cacheControl: { mode: 'off' } });
    for (const model of ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest']) assert.deepEqual(cacheSettings(model), {});
});
