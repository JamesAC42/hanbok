const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const { getAnalysisSchema } = require('../llm/analysisSchema');

const PROMPTS = [
    ['ko', require('../llm/prompt').ANALYSIS_PROMPT],
    ['es', require('../llm/prompt').ANALYSIS_PROMPT],
    ['ja', require('../llm/prompt_japanese').ANALYSIS_PROMPT],
    ['ru', require('../llm/prompt_russian').ANALYSIS_PROMPT],
    ['hi', require('../llm/prompt_hindi').ANALYSIS_PROMPT],
];

// The word builder draws one picture per step, so the analyzer must give the
// word's form each time (app/src/lib/wordBuild.js).
describe('conjugation steps', () => {
    for (const [lang, prompt] of PROMPTS) {
        test(`${lang}: every step gives the word's form, its piece and its meaning`, () => {
            const text = prompt(lang, 'en');
            assert.match(text, /form of the last step is the word exactly as it appears in the input/);
            const { schema } = getAnalysisSchema(`${text}sample`);
            const { conjugation } = schema.properties.analysis.properties.components.items.properties.grammar.properties;
            assert.ok(conjugation.properties.base_meaning);
            const step = conjugation.properties.steps.items;
            for (const key of ['step', 'explanation', 'form', 'piece', 'meaning']) assert.ok(step.properties[key], `${lang} ${key}`);
            assert.ok(step.required.includes('form'));
            assert.ok(!step.required.includes('meaning'), 'a bare stem has no meaning');
        });
    }

    test('lyrics prompts ask for the same', () => {
        for (const [lang, factory] of [['ko', require('../llm/prompt_lyrics')], ['ja', require('../llm/prompt_japanese_lyrics')]]) {
            const prompt = Object.values(factory).find((f) => typeof f === 'function');
            assert.match(prompt(lang, 'en'), /"form": "the whole word in/, lang);
        }
    });
});
