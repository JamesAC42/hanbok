const test = require('node:test');
const assert = require('node:assert');

const { TUTOR_PROMPT } = require('../llm/prompt_tutor');
const { wantsParts } = require('../lib/tutorParts');

test('parts are in the prompt only when the page asked for them', () => {
    assert.doesNotMatch(TUTOR_PROMPT('ko', 'en'), /```part/);
    const prompt = TUTOR_PROMPT('ko', 'en', null, { parts: true });
    assert.match(prompt, /```part/);
    assert.match(prompt, /User's question or message: $/);
    assert.doesNotMatch(prompt, /can't answer you/);
});

test('kinds that would be a dead end are ruled out', () => {
    assert.match(TUTOR_PROMPT('ko', 'en', null, { parts: true, skip: ['write', 'next'] }), /do not use "write" or "next"/);
});

test('the parts prompt names only the language being learned', () => {
    const prompt = TUTOR_PROMPT('nl', 'en', null, { parts: true });
    const mentions = prompt.split('\n').filter((l) => /korean|japanese/i.test(l));
    assert.strictEqual(mentions.length, 1); // the do-not-compare rule
    assert.doesNotMatch(prompt, /"r":/); // no reading for a language in Latin letters
    assert.match(TUTOR_PROMPT('ja', 'en', null, { parts: true }), /"r":"the reading in hiragana"/);
});

test('TUTOR_PARTS switches them off, and older pages never get them', () => {
    const before = process.env.TUTOR_PARTS;
    process.env.TUTOR_PARTS = 'true';
    assert.strictEqual(wantsParts(true), true);
    assert.strictEqual(wantsParts(undefined), false);
    process.env.TUTOR_PARTS = 'false';
    assert.strictEqual(wantsParts(true), false);
    if (before === undefined) delete process.env.TUTOR_PARTS; else process.env.TUTOR_PARTS = before;
});
