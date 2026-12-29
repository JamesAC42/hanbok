import test from 'node:test';
import assert from 'node:assert';
import { ownLineIdeas, showOwnLine } from '../src/lib/onboarding.js';

const on = { tier: 0, weekSentencesRemaining: 3, onboarding: { state: 'done', ownLine: 'on' } };

test('showOwnLine: only the on half', () => {
    assert.strictEqual(showOwnLine(on), true);
    assert.strictEqual(showOwnLine({ ...on, onboarding: { state: 'done', ownLine: 'off' } }), false);
    assert.strictEqual(showOwnLine({ ...on, onboarding: { state: 'done' } }), false);
    assert.strictEqual(showOwnLine(null), false);
});

test('showOwnLine: not when their own line would run into the weekly limit', () => {
    assert.strictEqual(showOwnLine({ ...on, weekSentencesRemaining: 0 }), false);
    assert.strictEqual(showOwnLine({ ...on, weekSentencesRemaining: undefined }), true);
    assert.strictEqual(showOwnLine({ ...on, weekSentencesRemaining: 0, tier: 2 }), true);
    assert.strictEqual(showOwnLine({ ...on, weekSentencesRemaining: 0, remainingSentenceAnalyses: 5 }), true);
});

test('ownLineIdeas: the first two things they picked, in screen order', () => {
    assert.strictEqual(ownLineIdeas('ko', ['texting', 'shows', 'songs']), 'Try a line from a show, or a song lyric.');
    assert.strictEqual(ownLineIdeas('ja', ['school']), 'Try a sentence from class.');
    assert.strictEqual(ownLineIdeas('zh', []), 'Try a line you saw or heard.');
});
