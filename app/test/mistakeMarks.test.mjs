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

test('a natural version shows only when it says something new', async () => {
    const { usableNatural } = await import('../src/lib/mistakeMarks.js');
    const base = { original: '나는 당신을 사랑합니다.' };
    assert.equal(usableNatural(base), null);
    assert.equal(usableNatural({ ...base, natural: { text: '나는 당신을 사랑합니다' } }), null);
    assert.equal(usableNatural({ ...base, corrected: '사랑합니다.', natural: { text: '사랑합니다.' } }), null);
    assert.deepEqual(usableNatural({ ...base, natural: { text: ' 사랑합니다. ', why: 'Drop the pronouns.' } }), { text: '사랑합니다.', why: 'Drop the pronouns.' });
});

test('changed words are marked, Japanese is left whole', async () => {
    const { changedWords } = await import('../src/lib/mistakeMarks.js');
    const parts = changedWords('우리는 내일 영화를 보러 가는 것을 계획하고 있어요.', '우리는 내일 영화를 보러 갈 계획이에요.');
    assert.deepEqual(parts.filter(p => p.mark).map(p => p.text), ['갈', '계획이에요.']);
    assert.equal(parts.map(p => p.text).join(''), '우리는 내일 영화를 보러 갈 계획이에요.');
    assert.deepEqual(changedWords('あなたの名前は何ですか？', 'お名前は何ですか？'), [{ text: 'お名前は何ですか？', mark: false }]);
});
