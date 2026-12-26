import test from 'node:test';
import assert from 'node:assert';
import { putWordFirst } from '../src/lib/studyOrder.js';

test('putWordFirst moves the emailed word to the front and leaves the rest in order', () => {
    const cards = [
        { contentType: 'word', contentId: 1 },
        { contentType: 'sentence', contentId: 10 },
        { contentType: 'word', contentId: 10 },
        { contentType: 'word', contentId: 3 },
    ];
    putWordFirst(cards, '10');
    assert.deepStrictEqual(cards.map((c) => `${c.contentType}:${c.contentId}`), ['word:10', 'word:1', 'sentence:10', 'word:3']);
    // Not in the session, no id, or already first: unchanged
    const before = cards.map((c) => c.contentId);
    putWordFirst(cards, 99);
    putWordFirst(cards, null);
    putWordFirst(cards, 10);
    assert.deepStrictEqual(cards.map((c) => c.contentId), before);
    assert.strictEqual(putWordFirst(undefined, 5), undefined);
});
