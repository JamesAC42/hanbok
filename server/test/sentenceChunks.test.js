const test = require('node:test');
const assert = require('node:assert');
const { buildChunksPrompt, parseChunksResponse, createSentenceChunks } = require('../lib/sentenceChunks');

const analysis = { sentence: { original: '今日はいい天気ですね', translation: "Nice weather today, isn't it?" }, components: [
    { text: '今日', meaning: 'today' }, { text: 'は' }, { text: 'いい' }, { text: '天気' }, { text: 'です' }, { text: 'ね' }] };

test('the prompt lists every word with its index', () => {
    const p = buildChunksPrompt({ originalLanguage: 'ja', translationLanguage: 'en', analysis });
    assert.match(p, /japanese/i);
    assert.match(p, /0: 今日 - today/);
    assert.match(p, /5: ね/);
});

test('chunks keep only real word indexes and need at least two', () => {
    const out = parseChunksResponse({ chunks: [{ components: ['0', 1], role: 'Topic', gloss: 'As for today' }, { components: ['2', '3', '4', '5', '9'], role: 'Main verb', gloss: 'nice weather' }] }, analysis);
    assert.deepStrictEqual(out.map(c => c.components), [['0', '1'], ['2', '3', '4', '5']]);
    assert.strictEqual(parseChunksResponse({ chunks: [{ components: ['0'] }] }, analysis), null);
    assert.strictEqual(parseChunksResponse('nope', analysis), null);
});

test('a sentence that already has chunks is not regenerated; new ones are stored', async () => {
    let calls = 0; let saved = null;
    const svc = createSentenceChunks({
        generate: async () => { calls++; return { chunks: [{ components: ['0', '1'], role: 'Topic' }, { components: ['2', '3', '4', '5'], role: 'Main verb' }] }; },
        getDb: () => ({ collection: () => ({ updateOne: async (q, u) => { saved = u; } }) }),
    });
    const have = [{ components: ['0'] }, { components: ['1'] }];
    assert.strictEqual(await svc.chunksFor({ sentenceId: 1, analysis: { ...analysis, chunks: have } }), have);
    assert.strictEqual(calls, 0);
    const made = await svc.chunksFor({ sentenceId: 2, originalLanguage: 'ja', analysis });
    assert.strictEqual(made.length, 2);
    assert.ok(saved.$set['analysis.chunks']);
});
