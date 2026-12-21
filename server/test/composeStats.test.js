const test = require('node:test');
const assert = require('node:assert');

// database.js reads these when it is first required.
process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';

const { summarizeCompose, snapshotFrom } = require('../controllers/admin/composeStats');
const { cleanEvent } = require('../lib/composeEvents');

const from = new Date('2026-12-01T00:00:00Z');
const to = new Date('2026-12-08T00:00:00Z');
let n = 0;
const answer = (fields) => {
    n += 1;
    return {
        attemptId: `a${n}`, userId: 1, tier: 0, setId: 'set-aaaa', promptId: `p${n}`, language: 'ko', level: 'beginner', source: 'level',
        input: 'typed', native: 'I drink coffee.', answer: '저는 커피를 마셔요.', model: 'gpt-5.5', ms: 4000, tryNumber: 1,
        createdAt: new Date('2026-12-02T10:00:00Z'), result: { score: 90, verdict: 'great', natural: '저는 커피를 마셔요.', errors: [] },
        ...fields,
    };
};
const set = (fields) => ({ setId: 'set-aaaa', userId: 1, language: 'ko', level: 'beginner', source: 'level', status: 'done', size: 8, startedAt: new Date('2026-12-02T09:59:00Z'), ...fields });

test('summarizeCompose counts people, finished sets, drop-off and returning writers', () => {
    const answers = [
        // User 1 answers all 8 of one set, retrying the first sentence.
        ...Array.from({ length: 8 }, (_, i) => answer({ promptId: `u1-${i}` })),
        answer({ promptId: 'u1-0', tryNumber: 2, result: { score: 100, verdict: 'perfect', errors: [] }, createdAt: new Date('2026-12-02T10:05:00Z') }),
        // ...and comes back two days later for a second set.
        answer({ setId: 'set-bbbb', promptId: 'u1-b', createdAt: new Date('2026-12-04T10:00:00Z'), input: 'voice' }),
        // User 2 answers two and gives up, with a particle mistake and a typo-level note.
        answer({ userId: 2, tier: 2, setId: 'set-cccc', promptId: 'u2-0', result: { score: 40, verdict: 'partial', errors: [{ type: 'particle', severity: 'error' }, { type: 'spacing', severity: 'note' }] } }),
        answer({ userId: 2, tier: 2, setId: 'set-cccc', promptId: 'u2-1', model: 'exact', ms: 5, result: { score: 100, verdict: 'perfect', errors: [] } }),
    ].sort((a, b) => a.createdAt - b.createdAt);
    const sets = [
        set({}),
        set({ setId: 'set-bbbb', status: 'active', startedAt: new Date('2026-12-04T09:59:00Z') }),
        set({ setId: 'set-cccc', userId: 2 }),
        set({ setId: 'set-dddd', userId: 3, status: 'done', endedBy: 'new_set' }),
    ];
    const events = [
        { type: 'page_view', userId: 4, at: from, meta: { first: true } },
        { type: 'page_view', visitorId: 'visitor-1', at: from },
        { type: 'reveal', userId: 2, setId: 'set-cccc', at: from },
        { type: 'why_try', userId: 4, at: from, meta: { pick: 'wrong' } },
        { type: 'why_try', userId: 4, at: from, meta: { pick: 'right' } },
        { type: 'limit_hit', userId: 1, at: from },
        { type: 'upgrade_click', userId: 1, at: from, meta: { where: 'limit' } },
        { type: 'first_sentence', userId: 1, at: from, meta: { ms: 2100, ready: false } },
        { type: 'first_sentence', userId: 1, at: from, meta: { ms: 90, ready: true } },
        { type: 'set_failed', userId: 3, at: from, meta: { reason: 'empty_grammar' } },
        // Someone pressed the mic three times: once it worked, once nothing was heard, once it broke.
        { type: 'mic_start', userId: 3, at: from }, { type: 'mic_start', userId: 3, at: from }, { type: 'mic_start', userId: 3, at: from },
        { type: 'dictation', userId: 3, at: from },
        { type: 'mic_failed', userId: 3, at: from, meta: { reason: 'empty' } },
        { type: 'dictation_failed', userId: 3, at: from },
        // The home card is seen by two people and pressed by one; the link after a
        // breakdown is pressed twice by the same person; the popup is seen once.
        { type: 'promo_view', userId: 4, at: from, meta: { where: 'home_promo' } },
        { type: 'promo_view', userId: 5, at: from, meta: { where: 'home_promo' } },
        { type: 'promo_view', userId: 5, at: from, meta: { where: 'home_promo' } },
        { type: 'promo_click', userId: 4, at: from, meta: { where: 'home_promo' } },
        { type: 'promo_click', userId: 1, at: from, meta: { where: 'analysis' } },
        { type: 'promo_click', userId: 1, at: from, meta: { where: 'analysis' } },
        { type: 'announcement_view', userId: 5, at: from },
        // Continue on a result: pressed twice by one person, once by another.
        { type: 'next_click', userId: 1, setId: 'set-aaaa', at: from, meta: { n: 1, where: 'result' } },
        { type: 'next_click', userId: 1, setId: 'set-aaaa', at: from, meta: { n: 2, where: 'result' } },
        { type: 'next_click', userId: 2, setId: 'set-cccc', at: from, meta: { n: 1, where: 'revealed' } },
    ];
    const users = [{ userId: 1, name: 'Ana', tier: 2 }, { userId: 2, name: 'Bo', tier: 2 }, { userId: 3, name: 'Cy', tier: 0 }];
    const out = summarizeCompose({ answers, sets, events, users, firstTier: new Map([[1, 0], [2, 2]]), from, to });

    assert.strictEqual(out.tiles.writers.value, 2);
    assert.strictEqual(out.tiles.sets.value, 4);
    assert.strictEqual(out.tiles.answers.value, 12);
    assert.strictEqual(out.tiles.finishRate, 0.25);
    assert.strictEqual(out.tiles.returning, 1);

    const step = (key) => out.funnel.find((f) => f.key === key).people;
    assert.strictEqual(step('saw'), 4); // 1, 2, 3 and the page-view-only user 4
    assert.strictEqual(step('started'), 3);
    assert.strictEqual(step('answered'), 2);
    assert.strictEqual(step('finished'), 1);
    assert.strictEqual(step('second'), 1);
    assert.strictEqual(out.anonVisitors, 1);

    // Sets that reached 1, 2, 3 and 8 sentences done. Set cccc has 2 answers and 1 reveal.
    assert.deepStrictEqual(out.dropOff.map((d) => d.sets), [3, 2, 2, 1, 1, 1, 1, 1]);
    const ending = (key) => out.endings.find((e) => e.key === key)?.count || 0;
    assert.strictEqual(ending('finished'), 1);
    assert.strictEqual(ending('left open'), 1);
    assert.strictEqual(ending('ended early'), 1);
    assert.strictEqual(ending('started a new set instead'), 1);

    // Only real mistakes count, not notes.
    assert.deepStrictEqual(out.scores.errorTypes, [{ key: 'particle', count: 1 }]);
    assert.strictEqual(out.habits.retries, 1);
    assert.strictEqual(out.habits.reveals, 1);
    assert.strictEqual(out.habits.exactMatches, 1);
    assert.strictEqual(out.splits.input.find((r) => r.key === 'voice').answers, 1);

    assert.strictEqual(out.money.upgradedAfterPracticing, 1); // Ana started free, Bo was already paying
    assert.strictEqual(out.money.limitPeople, 1);
    assert.deepStrictEqual(out.money.upgradeWhere, [{ key: 'limit', count: 1 }]);

    // Exact matches skip the model, so they stay out of the grading time.
    assert.strictEqual(out.health.gradeMedianMs, 4000);
    assert.strictEqual(out.health.firstSentenceMedianMs, 2100);
    assert.strictEqual(out.health.startsInstant, 1);
    assert.deepStrictEqual(out.health.setFailed, [{ key: 'empty_grammar', count: 1 }]);
    assert.deepStrictEqual(out.why.tries.map((t) => t.key).sort(), ['right', 'wrong']);
    assert.strictEqual(out.why.firstVisits, 1);

    // Ana's 10 answers were graded while she was free, which is past the weekly free allowance of 5.
    assert.deepStrictEqual(out.money.free, { limit: 5, people: 1, answers: 10, medianAnswers: 10, usedFullAllowance: 1 });
    assert.deepStrictEqual(out.found.entry, [
        { key: 'home_promo', views: 3, viewers: 2, clicks: 1, clickers: 1 },
        { key: 'analysis', views: null, viewers: null, clicks: 2, clickers: 1 },
        { key: 'announcement', views: 1, viewers: 1, clicks: 0, clickers: 0 },
    ]);
    const snap = snapshotFrom(out);
    assert.strictEqual(snap.entry.length, 3);
    assert.deepStrictEqual(snap.problems.setFailed, [{ key: 'empty_grammar', count: 1 }]);
    assert.strictEqual(snap.problems.startClicks, 0);
    assert.strictEqual(snap.problems.startsInstant, 1);
    assert.deepStrictEqual(snap.problems.mic, { starts: 3, heard: 1, empty: 1, failed: 1, blocked: 0 });
    assert.strictEqual(snap.limitPeople, 1);
    assert.deepStrictEqual(snap.dropOff.slice(0, 2), [{ key: '1', sets: 3 }, { key: '2', sets: 2 }]);
    assert.deepStrictEqual(snap.nextClicks, { key: 'next_click', uses: 3, people: 2 });
    assert.strictEqual(snapshotFrom(summarizeCompose({ answers: [], sets: [], events: [], from, to })).nextClicks.uses, 0);
    assert.strictEqual(snap.upgradeClicks, 1);
    assert.deepStrictEqual(snap.byPlan.find((r) => r.plan === 'Free'), { plan: 'Free', people: 1, answers: 10 });
    assert.strictEqual(JSON.stringify(snap).includes('Ana'), false);

    assert.strictEqual(out.topWriters[0].name, 'Ana');
    assert.strictEqual(out.topWriters[0].finished, 1);
    assert.strictEqual(out.lowAnswers.length, 1);
    assert.strictEqual(out.lowAnswers[0].errors[0], 'particle');
    assert.strictEqual(out.recentSets[0].setId, 'set-bbbb');
});

test('summarizeCompose handles an empty period', () => {
    const out = summarizeCompose({ answers: [], sets: [], events: [], from, to });
    assert.strictEqual(out.tiles.writers.value, 0);
    assert.strictEqual(out.tiles.finishRate, null);
    assert.strictEqual(out.tiles.avgScore.value, null);
    assert.strictEqual(out.daily.length >= 7, true);
});

test('compose events keep known types and safe fields only', () => {
    assert.strictEqual(cleanEvent({ type: 'made_up' }), null);
    assert.deepStrictEqual(cleanEvent({ type: 'next_click', meta: { n: 1, where: 'result' } }).meta, { n: 1, where: 'result' });
    const doc = cleanEvent({ type: 'why_try', userId: 7, tier: 0, setId: 'AbC_123-xyz', meta: { pick: 'right', secret: 'x', ms: 12 } });
    assert.strictEqual(doc.userId, 7);
    assert.strictEqual(doc.setId, 'AbC_123-xyz');
    assert.deepStrictEqual(doc.meta, { pick: 'right', ms: 12 });
    const anon = cleanEvent({ type: 'page_view', visitorId: 'v-abc12345', setId: '../../etc' });
    assert.strictEqual(anon.userId, null);
    assert.strictEqual(anon.visitorId, 'v-abc12345');
    assert.strictEqual(anon.setId, undefined);
});
