import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSongQuiz, shortMeaning, gapLine, GAP } from '../src/lib/songQuiz.js';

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

// The same words with where they're sung, as buildStudyNotes returns them now.
const sung = [
    { ko: '나', en: 'I, me', seen: '난', line: '난 더 깊이 빠져가', lineEn: 'I sink deeper' },
    { ko: '떠나다', en: 'to leave', seen: '떠나고', line: '네가 먼저 떠나고', lineEn: 'You left first' },
    { ko: '사랑하다', en: 'to love', seen: '사랑했던', line: '미치도록 사랑했던', lineEn: 'Whom I loved madly' },
    { ko: '눈물', en: 'tears', seen: '눈물이', line: '눈물이 차올라', lineEn: 'Tears well up' },
    { ko: '비', en: 'rain', seen: '비가', line: '여긴 온종일 비가 왔어', lineEn: 'It rained all day here' },
    { ko: '말', en: 'word; speech', seen: '말', line: '아무 말도 못 해', lineEn: "I can't say a word" },
];

test('every other question fills a gap in a line of the song', () => {
    const quiz = buildSongQuiz(sung, { seed: 'woodz-drowning:0' });
    assert.equal(quiz.length, 5);
    assert.deepEqual(quiz.map((q) => q.type), ['meaning', 'gap', 'meaning', 'gap', 'meaning']);
    const gap = quiz[1];
    assert.equal(gap.ko, '떠나다');
    assert.equal(gap.line, `네가 먼저 ${GAP}`);
    assert.equal(gap.lineEn, 'You left first');
    assert.equal(gap.choices[gap.answer], '떠나고');
    assert.equal(new Set(gap.choices).size, 4);
    // no wrong choice is sung in the same line
    for (const c of gap.choices) if (c !== '떠나고') assert.ok(!'네가 먼저 떠나고'.includes(c));
});

test('a word whose sung form is not in its line gets a meaning question instead', () => {
    assert.equal(gapLine({ seen: '떠났어', line: '네가 먼저 떠나고' }), null);
    const quiz = buildSongQuiz(sung.map((w) => ({ ...w, line: '' })), { seed: 'x' });
    assert.ok(quiz.every((q) => q.type === 'meaning'));
    assert.deepEqual(buildSongQuiz(sung, { seed: 'x', gaps: false }).map((q) => q.type), Array(5).fill('meaning'));
});

test('a word sung twice in the line gets a gap each time, and never inside another word', () => {
    const line = '내 맘이란 추는 나를 더 깊게 더 깊게 붙잡아';
    assert.equal(gapLine({ seen: '더', line }), `내 맘이란 추는 나를 ${GAP} 깊게 ${GAP} 깊게 붙잡아`);
    assert.equal(gapLine({ seen: '더', line: '더워 더 와' }), `더워 ${GAP} 와`);
    assert.equal(gapLine({ seen: '떠나', line: '네가 먼저 떠나고' }), `네가 먼저 ${GAP}고`);
    assert.equal(gapLine({ seen: '비가', line: '비가, 비가 왔어' }), `${GAP}, ${GAP} 왔어`);
    assert.equal(gapLine({ seen: '눈물', line: '잠겨 눈물로' }), `잠겨 ${GAP}로`);
});
