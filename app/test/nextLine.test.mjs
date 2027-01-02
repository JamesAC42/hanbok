import test from 'node:test';
import assert from 'node:assert';
import { breakdownsLeft, nextLineIdea, nextLinePlaceholder, showNextLine } from '../src/lib/nextLine.js';

const on = { tier: 0, weekSentencesRemaining: 2, nextLine: 'on' };

test('the box is only for the on half', () => {
    assert.strictEqual(showNextLine(on), true);
    assert.strictEqual(showNextLine({ ...on, nextLine: 'off' }), false);
    assert.strictEqual(showNextLine({ ...on, nextLine: null }), false);
    assert.strictEqual(showNextLine(null), false);
});

test('no box once the next sentence would run into the weekly limit', () => {
    assert.strictEqual(showNextLine({ ...on, weekSentencesRemaining: 0 }), false);
    assert.strictEqual(showNextLine({ ...on, weekSentencesRemaining: 0, tier: 2 }), true);
    assert.strictEqual(showNextLine({ ...on, weekSentencesRemaining: 0, remainingSentenceAnalyses: 5 }), true);
});

test('the count is for free accounts only', () => {
    assert.strictEqual(breakdownsLeft(on), '2 free breakdowns left this week');
    assert.strictEqual(breakdownsLeft({ ...on, weekSentencesRemaining: 1 }), '1 free breakdown left this week');
    assert.strictEqual(breakdownsLeft({ ...on, tier: 2 }), '');
    assert.strictEqual(breakdownsLeft({ ...on, weekSentencesRemaining: undefined }), '');
});

test('ideas follow the plan, and the placeholder never names the wrong language', () => {
    assert.strictEqual(nextLineIdea('ko', ['songs']), 'Try a song lyric.');
    assert.strictEqual(nextLineIdea('ko', undefined), 'Try a song lyric, a text from a friend, or a line from a show.');
    assert.strictEqual(nextLinePlaceholder('ja'), 'In Japanese or English');
    assert.strictEqual(nextLinePlaceholder('es'), 'Type or paste a sentence');
});
