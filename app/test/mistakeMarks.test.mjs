import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usableMistakes, markParts } from '../src/lib/mistakeMarks.js';

test('keeps only mistakes with a wrong part and a different fix', () => {
    const list = usableMistakes({
        mistakes: [
            { wrong: '커피을', fix: '커피를', why: 'Vowel, so 를.' },
            { wrong: ' 덥어요 ', fix: '더워요' },
            { wrong: '같아요', fix: '같아요', why: 'Same' },
            { wrong: '', fix: 'x' },
            null,
        ],
    });
    assert.deepEqual(list, [
        { wrong: '커피을', fix: '커피를', why: 'Vowel, so 를.' },
        { wrong: '덥어요', fix: '더워요', why: '' },
    ]);
    assert.deepEqual(usableMistakes({}), []);
    assert.deepEqual(usableMistakes(undefined), []);
});

test('marks each part where it appears', () => {
    assert.deepEqual(markParts('저는 커피을 좋아해요.', ['커피을']), [
        { text: '저는 ', mark: false },
        { text: '커피을', mark: true },
        { text: ' 좋아해요.', mark: false },
    ]);
    assert.deepEqual(markParts('할머니가 지금 집에 있어요.', ['할머니가', '있어요']).filter((p) => p.mark).map((p) => p.text), ['할머니가', '있어요']);
});

test('skips parts that are missing or overlap', () => {
    assert.deepEqual(markParts('날씨가 더워요.', ['덥어요']), [{ text: '날씨가 더워요.', mark: false }]);
    assert.deepEqual(markParts('사람 이에요', ['사람 이에요', '이에요']).filter((p) => p.mark).map((p) => p.text), ['사람 이에요']);
    assert.deepEqual(markParts('', ['x']), []);
});

test('marks a repeated word in order', () => {
    const parts = markParts('나는 나는 가요', ['나는', '나는']);
    assert.deepEqual(parts.filter((p) => p.mark).length, 2);
});

test('grammar labels in the reason read as plain words', () => {
    const [m] = usableMistakes({ mistakes: [{ wrong: '커피을', fix: '커피를', why: 'It takes the object_particle 를.' }] });
    assert.equal(m.why, 'It takes the object particle 를.');
});
