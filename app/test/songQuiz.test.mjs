import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSongQuiz, shortMeaning } from '../src/lib/songQuiz.js';

// Key words of "Drowning" (WOODZ) as buildStudyNotes returns them.
const words = [
    { ko: '나', rom: '', en: 'I, me' },
    { ko: '더', rom: '', en: 'more' },
    { ko: '깊다', rom: '', en: 'deeply' },
    { ko: '너', rom: '', en: 'you' },
    { ko: '떠나다', rom: '', en: 'to leave' },
    { ko: '사랑하다', rom: '', en: 'to love' },
    { ko: '금세', rom: '', en: 'in a moment, soon, quickly' },
    { ko: '말', rom: '', en: 'word; speech' },
    { ko: '눈물', rom: '', en: 'tears' },
];

test('asks the most useful words first, five at most, with four choices', () => {
    const quiz = buildSongQuiz(words, { seed: 'woodz-drowning:0' });
    assert.equal(quiz.length, 5);
    assert.deepEqual(quiz.map((q) => q.ko), ['나', '더', '깊다', '너', '떠나다']);
    for (const q of quiz) {
        assert.equal(q.choices.length, 4);
        assert.equal(new Set(q.choices).size, 4);
        assert.equal(q.choices[q.answer], shortMeaning(q.en));
    }
});

test('same seed, same quiz; another round reshuffles', () => {
    const a = buildSongQuiz(words, { seed: 'woodz-drowning:0' });
    const b = buildSongQuiz(words, { seed: 'woodz-drowning:0' });
    assert.deepEqual(a, b);
    const c = buildSongQuiz(words, { seed: 'woodz-drowning:1' });
    assert.notDeepEqual(a.map((q) => q.choices), c.map((q) => q.choices));
});

test('meanings are cut short for the buttons', () => {
    assert.equal(shortMeaning('in a moment, soon, quickly'), 'in a moment, soon');
    assert.equal(shortMeaning('word; speech'), 'word');
});

test('never offers a second answer that means the same thing', () => {
    const quiz = buildSongQuiz([
        { ko: '너', en: 'you' },
        { ko: '넌', en: 'You (informal)' },
        { ko: '비', en: 'rain' },
        { ko: '눈', en: 'eye' },
        { ko: '왜', en: 'why' },
    ], { seed: 's' });
    const first = quiz.find((q) => q.ko === '너');
    assert.ok(first);
    assert.ok(!first.choices.includes('You (informal)'));
});

test('too few words means no quiz', () => {
    assert.deepEqual(buildSongQuiz(words.slice(0, 3), { seed: 'x' }), []);
});
