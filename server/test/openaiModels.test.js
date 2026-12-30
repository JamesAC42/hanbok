const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

process.env.OPENAI_API_KEY = 'test-key';

const { FAST_MODEL, CAREFUL_MODEL, quickSettings } = require('../llm/openaiModels');
const { coachTurn, recapCall } = require('../speak/coach');
const { findScenario } = require('../speak/scenarios');

const answerWith = (t, content) => {
    const bodies = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        bodies.push(JSON.parse(options.body));
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }), { status: 200 });
    });
    return bodies;
};
const transcript = [
    { who: 'horang', text: 'いらっしゃいませ！何名様ですか？' },
    { who: 'you', text: 'ふたりです' },
    { who: 'horang', text: 'こちらへどうぞ。' },
];
const call = { scenario: findScenario('cafe'), assist: 'guided', language: 'ja', nativeLanguage: 'en', transcript };

test('GPT-6 models run without thinking and with their own name for the output limit', () => {
    assert.deepEqual(quickSettings('gpt-6-luna', { temperature: 0, maxTokens: 500 }), { reasoning_effort: 'none', temperature: 0, max_completion_tokens: 500 });
    assert.deepEqual(quickSettings('gpt-4.1', { temperature: 0, maxTokens: 500 }), { temperature: 0, max_tokens: 500 });
    assert.deepEqual(quickSettings('gpt-6.1-terra'), { reasoning_effort: 'none' });
});

test('no code still asks for gpt-4.1, which stops on 2027-01-14', () => {
    const root = path.join(__dirname, '..');
    for (const dir of ['llm', 'grammar', 'compose', 'speak', 'controllers', 'jobs', 'utils', 'services']) {
        for (const file of fs.readdirSync(path.join(root, dir), { recursive: true })) {
            if (!String(file).endsWith('.js')) continue;
            assert.doesNotMatch(fs.readFileSync(path.join(root, dir, String(file)), 'utf8'), /['"]gpt-4\.1/, String(file));
        }
    }
});

test('the coach is told which line to caption', async (t) => {
    const bodies = answerWith(t, { goals_done: [1, 9] });
    assert.deepEqual((await coachTurn(call)).goals_done, [1]);
    assert.equal(bodies[0].model, FAST_MODEL);
    assert.match(bodies[0].messages[1].content, /the only line to translate and romanize:\nこちらへどうぞ。$/);
    await coachTurn({ ...call, transcript: [] });
    assert.equal(bodies[1].messages[1].content, '(nothing yet)');
});

test("the recap never shows the learner's own mistake as a grammar example", async (t) => {
    const bodies = answerWith(t, {
        grammar: [
            { pattern: '을/를', level: 1, example: { original: '저는 커피을 좋아해요', translation: 'I like coffee.' } },
            { pattern: '주세요', level: 1, example: { original: '포장해 주세요.', translation: 'To go, please.' } },
        ],
        fixes: [{ said: '저는 커피을 좋아해요.', better: '저는 커피를 좋아해요.', why: '' }],
    });
    const recap = await recapCall({ ...call, language: 'ko', level: 'beginner', goals: [], tips: [] });
    assert.equal(bodies[0].model, CAREFUL_MODEL);
    assert.deepEqual(recap.grammar.map((g) => g.example.original), ['저는 커피를 좋아해요.', '포장해 주세요.']);
    assert.equal(recap.fixes.length, 1);
});
