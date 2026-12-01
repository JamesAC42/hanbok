import test from 'node:test';
import assert from 'node:assert';
import { insertedRuns, markedSegments, sameSentence } from '../src/lib/composeDiff.js';

test('insertedRuns marks only the changed characters', () => {
    const runs = insertedRuns('도서관을 갔어요', '도서관에 갔어요');
    assert.deepStrictEqual(runs.filter((r) => r.added).map((r) => r.text), ['에']);
    assert.strictEqual(runs.map((r) => r.text).join(''), '도서관에 갔어요');
});

test('insertedRuns ignores punctuation-only changes', () => {
    assert.deepStrictEqual(insertedRuns('좋아요', '좋아요.').filter((r) => r.added), []);
});

test('markedSegments splits the answer around anchored errors', () => {
    const segs = markedSegments('어제 도서관을 갔어요', [{ n: 1, start: 3, end: 7 }, { n: 2, start: null, end: null }]);
    assert.deepStrictEqual(segs.map((s) => [s.text, !!s.error]), [['어제 ', false], ['도서관을', true], [' 갔어요', false]]);
});

test('sameSentence ignores spacing and punctuation', () => {
    assert.ok(sameSentence('공부하러 카페에 가요.', '공부하러카페에 가요'));
    assert.ok(!sameSentence('카페에 가요', '카페가 가요'));
});
