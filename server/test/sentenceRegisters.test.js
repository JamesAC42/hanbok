const test = require('node:test');
const assert = require('node:assert');
const { buildRegistersPrompt, parseRegistersResponse, createSentenceRegisters } = require('../lib/sentenceRegisters');

const ways = [
    { level: 'casual', text: '밥 먹었어?', reading: 'bam meogeosseo?', when: 'Friends', change: '' },
    { level: 'polite', text: '밥 먹었어요?', reading: 'bam meogeosseoyo?', when: 'Most adults', change: 'Added -요' },
    { level: 'formal', text: '식사하셨습니까?', reading: 'siksahasyeotseumnikka?', when: 'Boss', change: 'Honorific verb' },
];

test('the prompt names the language and each level', () => {
    const p = buildRegistersPrompt({ originalLanguage: 'ja', text: 'また会いたいです', analysis: {} });
    assert.match(p, /Japanese teacher/);
    assert.match(p, /- casual:.*\n- polite:.*\n- formal:/);
    assert.match(p, /hiragana/);
});

test('ways come back in level order with labels; split replies are joined', () => {
    const out = parseRegistersResponse({ current: 'casual', ways: [ways[2], ways[0], ways[1]] }, 'ko');
    assert.deepStrictEqual(out.ways.map(w => w.level), ['casual', 'polite', 'formal']);
    assert.strictEqual(out.ways[0].label, 'Casual (반말)');
    assert.strictEqual(out.current, 'casual');
    const split = parseRegistersResponse([{ current: 'polite' }, { ways }], 'ko');
    assert.strictEqual(split.current, 'polite');
    assert.strictEqual(parseRegistersResponse({ ways: [ways[0]] }, 'ko'), null);
    assert.strictEqual(parseRegistersResponse({ ways }, 'zh'), null);
});

test('registers are made once and stored', async () => {
    let calls = 0; let saved = null;
    const svc = createSentenceRegisters({
        generate: async () => { calls++; return { current: 'casual', ways }; },
        getDb: () => ({ collection: () => ({ updateOne: async (q, u) => { saved = u; } }) }),
    });
    const have = { current: 'polite', ways };
    assert.strictEqual(await svc.registersFor({ sentenceId: 1, originalLanguage: 'ko', analysis: { registers: have } }), have);
    assert.strictEqual(calls, 0);
    assert.strictEqual(await svc.registersFor({ sentenceId: 3, originalLanguage: 'zh', analysis: {} }), null);
    const made = await svc.registersFor({ sentenceId: 2, originalLanguage: 'ko', text: '밥 먹었어?', analysis: {} });
    assert.strictEqual(made.ways.length, 3);
    assert.ok(saved.$set['analysis.registers']);
});
