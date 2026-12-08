const test = require('node:test');
const assert = require('node:assert');

const { resolveTutorLanguage } = require('../lib/tutorLanguage');
const { TUTOR_PROMPT } = require('../llm/prompt_tutor');

test('a sentence chat uses the sentence language, whatever the browser sends', () => {
    // The /tutor page sent 'ko' for a Dutch sentence (feedback from a Dutch learner).
    assert.strictEqual(resolveTutorLanguage({ sentence: { originalLanguage: 'nl' }, requested: 'ko' }), 'nl');
    assert.strictEqual(resolveTutorLanguage({ sentence: { originalLanguage: 'ru' }, conversation: { targetLanguage: 'ko' }, requested: 'ko' }), 'ru');
    for (const code of ['ja', 'zh', 'zh-TW', 'es', 'de', 'hi']) {
        assert.strictEqual(resolveTutorLanguage({ sentence: { originalLanguage: code }, requested: 'ko' }), code);
    }
});

test('a chat keeps the language it started with', () => {
    assert.strictEqual(resolveTutorLanguage({ conversation: { targetLanguage: 'ja' }, requested: 'ko' }), 'ja');
});

test('falls back to the request, then Korean', () => {
    assert.strictEqual(resolveTutorLanguage({ requested: 'fr' }), 'fr');
    assert.strictEqual(resolveTutorLanguage({ requested: 'xx' }), 'ko');
    assert.strictEqual(resolveTutorLanguage({ sentence: { originalLanguage: 'bogus' }, requested: 'es' }), 'es');
    assert.strictEqual(resolveTutorLanguage(), 'ko');
});

test('the prompt for a non-Korean language never mentions Korean except as a do-not', () => {
    const prompt = TUTOR_PROMPT('nl', 'en', { sentenceId: 1, sentence: { text: 'door er van alles uit te flappen', translation: 'x' } });
    assert.match(prompt, /expert Dutch language tutor/);
    assert.match(prompt, /do not compare it with/);
    const mentions = prompt.split('\n').filter((l) => /korean/i.test(l));
    assert.deepStrictEqual(mentions.length, 1);
});
