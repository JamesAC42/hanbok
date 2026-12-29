import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWord } from '../src/lib/wordBuild.js';
import { drawBuild, sceneWidth } from '../src/lib/wordBuildDraw.js';
import { joinSyllable, splitSyllable } from '../src/lib/hangulStrokes.js';

// steps as [form, piece] pairs, the way the analyzer fills them in
const word = (dictionary, text, steps, extra = {}) => ({
    text,
    dictionary_form: dictionary,
    grammar: { conjugation: { base_meaning: 'base', steps: steps.map(([form, piece, meaning]) => ({ step: `to ${form}`, explanation: 'why', form, piece, meaning })) }, ...extra },
});
const forms = (b) => b.frames.map((f) => f.form);
const labels = (b) => b.steps.map((s) => s.label);

// Which step each letter of the finished word came from.
const owners = (b) => b.frames.at(-1).owners.map((tile) => tile.join('')).join(' ');

const WORDS = [
    ['ko', word('오다', '왔어', [['오', '다'], ['왔', '았', 'came'], ['왔어', '어', 'came (casual)']])],
    ['ko', word('춥다', '추워서', [['춥', '다'], ['추워서', '어서', 'because it is cold']])],
    ['ko', word('모르다', '몰라요', [['모르', '다'], ['몰라요', '아요', "don't know"]])],
    ['ko', word('듣다', '들었는데', [['듣', '다'], ['들었', '었'], ['들었는데', '는데']])],
    ['ko', word('하다', '했습니다', [['하', '다'], ['했', '였'], ['했습니다', '습니다']])],
    ['ko', word('마시다', '마셔요', [['마시', '다'], ['마셔요', '어요']])],
    ['ko', word('되다', '돼', [['되', '다'], ['돼', '어']])],
    ['ko', word('만들다', '만드는', [['만들', '다'], ['만드는', '는']])],
    ['ja', word('行く', '行かなかった', [['行か', 'か'], ['行かない', 'ない'], ['行かなかった', 'かった']])],
    ['ja', word('書く', '書いて', [['書いて', 'て']])],
    ['ja', word('食べる', '食べた', [['食べ', 'る'], ['食べた', 'た']])],
    ['ru', word('читать', 'читала', [['чита', 'ть'], ['читал', 'л'], ['читала', 'а']])],
];

test('every word ends as it stands in the sentence', () => {
    WORDS.forEach(([language, w]) => {
        const b = buildWord(w, language);
        assert.equal(b.frames[0].form, w.dictionary_form);
        assert.equal(b.frames.at(-1).form, w.text);
        assert.equal(b.steps.length, b.frames.length - 1);
    });
});

test('the picture is finite and ends on exactly the letters of each form, at any point', () => {
    const numbers = (v) => (typeof v === 'number' ? [v] : typeof v === 'string' ? [...v.matchAll(/NaN|undefined|Infinity/g)].map(() => NaN) : v && typeof v === 'object' ? Object.values(v).flatMap(numbers) : []);
    WORDS.forEach(([language, w]) => {
        const b = buildWord(w, language);
        assert.ok(sceneWidth(b) > 0);
        for (let t = 0; t <= b.steps.length + 1e-9; t += 0.05) {
            const { tiles, letters, sparks, hit } = drawBuild(b, t);
            assert.ok(tiles.length && letters.length, `${w.text} at ${t}`);
            assert.ok(numbers([tiles, letters, sparks, hit]).every(Number.isFinite), `${w.text} at ${t}`);
            const keys = [...tiles, ...letters, ...sparks].map((x) => x.key);
            assert.equal(new Set(keys).size, keys.length, `${w.text} at ${t}: keys repeat`);
        }
        b.frames.forEach((f, i) => assert.equal(drawBuild(b, i).tiles.length, [...f.form].length));
        assert.ok(drawBuild(b, 99).tiles.length === [...w.text].length, 'past the end stays at the end');
    });
});

test('the bouncing is over by the end of a step, so holding on it never jumps', () => {
    WORDS.forEach(([language, w]) => {
        const b = buildWord(w, language);
        b.steps.forEach((_, i) => {
            const near = drawBuild(b, i + 0.998);
            const there = drawBuild(b, i + 1);
            const shown = near.tiles.filter((x) => x.opacity > 0.01);
            const spots = (list) => [...new Set(list.map((x) => Math.round(x.x / 4)))].sort((p, q) => p - q);
            assert.deepEqual(spots(shown), spots(there.tiles), `${w.text} step ${i}`);
            shown.forEach(({ pose }) => assert.ok(!pose || (Math.abs(pose.dx) < 0.5 && Math.abs(pose.dy) < 0.5 && Math.abs(pose.sx - 1) < 0.01 && Math.abs(pose.sy - 1) < 0.01), `${w.text} step ${i}`));
            assert.equal(near.sparks.length, 0);
        });
        const finish = drawBuild(b, b.steps.length, 0.4);
        assert.ok(finish.sparks.length && finish.hit > 0);
        const lit = drawBuild(b, b.steps.length, 1);
        assert.equal(lit.sparks.length, 0);
        assert.ok(lit.tiles.every((x) => x.glow === 1));
    });
});

test('a contraction keeps who brought which letter: 오 + 았 = 왔', () => {
    const b = buildWord(WORDS[0][1], 'ko');
    assert.deepEqual(labels(b), ['−다', '+았', '+어']);
    // ㅇ and ㅗ from 오, ㅏ and ㅆ from 았, then 어
    assert.equal(owners(b), '0011 22');
    assert.deepEqual(b.frames.map((f) => f.meaning), ['base', '', 'came', 'came (casual)']);
});

test('irregular stems move instead of vanishing', () => {
    const cold = buildWord(WORDS[1][1], 'ko').steps[1].plan;
    const bieup = cold.sourceParts.findIndex((p) => p.jamo === 'ㅂ');
    const turned = cold.moves.find((m) => m.from === bieup);
    assert.equal(cold.targetParts[turned.to].jamo, 'ㅜ'); // 춥 → 추우

    const know = buildWord(WORDS[2][1], 'ko').steps[1].plan;
    assert.ok(know.moves.some((m) => m.twin && know.targetParts[m.to].jamo === 'ㄹ')); // 르 splits into ㄹㄹ

    assert.equal(buildWord(WORDS[6][1], 'ko').steps[1].label, '+어'); // 되 + 어 = 돼
});

test('Japanese rows and sound changes read as a change, not a loss', () => {
    const go = buildWord(WORDS[8][1], 'ja');
    assert.deepEqual(labels(go).slice(0, 2), ['く→か', '+ない']);
    const write = buildWord(WORDS[9][1], 'ja').steps[0].plan;
    assert.deepEqual(write.gone, []); // く becomes い, nothing falls
});

test('adds the step everyone skips: taking off 다', () => {
    const b = buildWord(word('가다', '갔어요', [['갔', '았', 'went'], ['갔어요', '어요', 'went (polite)']]), 'ko');
    assert.deepEqual(forms(b), ['가다', '가', '갔', '갔어요']);
    assert.equal(b.frames[1].stem, true);
});

test('reads the forms out of breakdowns saved before steps had them', () => {
    const old = (dictionary, text, steps, particles) => ({ text, dictionary_form: dictionary, grammar: { particles, conjugation: { steps: steps.map((s) => (typeof s === 'string' ? { step: s, explanation: '' } : { step: s[0], explanation: s[1] })) } } });
    assert.deepEqual(forms(buildWord(old('오다', '왔어', ['Remove -다 from 오다', '오 + 았 contracts to 왔-', 'Add -어: 왔어']), 'ko')), ['오다', '오', '왔', '왔어']);
    // "X + Y" with no result names the word before the step.
    const b = buildWord(old('어리다', '어려서부터', ['어리다 + 아/어', '어려 + 서', '어려서 + 부터']), 'ko');
    assert.deepEqual(forms(b), ['어리다', '어리', '어려', '어려서', '어려서부터']);
    assert.equal(b.frames[2].notes[0].title, '어리다 + 아/어');
    // A particle the steps leave out still arrives, with its own note.
    const p = buildWord(old('먹다', '먹기는', ['Add -기: 먹기'], [{ particle: '는', function: 'topic' }]), 'ko');
    assert.deepEqual(forms(p), ['먹다', '먹', '먹기', '먹기는']);
    assert.equal(p.frames.at(-1).notes[0].text, 'topic');
    // Other languages have no parser: straight from the dictionary form to the word.
    assert.deepEqual(forms(buildWord(old('hablar', 'hablamos', ['Remove -ar', 'Add -amos']), 'es')), ['hablar', 'hablamos']);
});

test('a misspelled word builds into the right one, or not at all', () => {
    const slip = (text, ...steps) => word('듣다', text, steps);
    const right = [['듣', '다'], ['들었', '었', 'heard'], ['들었어요', '어요', 'heard (polite)']];
    const wrong = [['듣', '다'], ['듣었', '었'], ['듣었어요', '어요']];
    const listed = [{ wrong: '듣었어요', fix: '들었어요', why: 'ㄷ irregular' }];

    const b = buildWord(slip('듣었어요', ...right), 'ko', listed);
    assert.deepEqual(forms(b), ['듣다', '듣', '들었', '들었어요']);
    assert.equal(b.instead, '듣었어요');
    // The mistake is named by a part of the word, or inside a longer phrase.
    assert.equal(buildWord(slip('듣었어요', ...right), 'ko', [{ wrong: '듣었', fix: '들었' }]).instead, '듣었어요');
    assert.equal(buildWord(slip('듣었어요', ...right), 'ko', [{ wrong: '노래을 듣었어요', fix: '노래를 들었어요' }]).instead, '듣었어요');

    // Steps that build the mistake are never shown, nor are old ones that don't say.
    assert.equal(buildWord(slip('듣었어요', ...wrong), 'ko', listed), null);
    assert.equal(buildWord({ text: '듣었어요', dictionary_form: '듣다', grammar: { conjugation: { steps: ['Remove 다', 'Add 었: 듣었', 'Add 어요: 듣었어요'] } } }, 'ko', listed), null);

    // A mistake elsewhere in the sentence changes nothing, even right beside it.
    const fine = buildWord(slip('들었어요', ...right), 'ko', [{ wrong: '음악을 들었어요', fix: '음악을 많이 들었어요' }, { wrong: '커피을', fix: '커피를' }]);
    assert.deepEqual([forms(fine).at(-1), fine.instead], ['들었어요', '']);
    assert.equal(buildWord(slip('들었어요', ...right), 'ko', 'odd').instead, '');
});

test('odd data never breaks the page', () => {
    assert.equal(buildWord(null, 'ko'), null);
    assert.equal(buildWord({ text: '지', grammar: { conjugation: { steps: 'none' } } }, 'ko'), null);
    assert.equal(buildWord({ text: '지', grammar: { conjugation: { steps: [] } } }, 'ko'), null);
    assert.equal(buildWord(word('좋다', '좋다', [['좋다', '']]), 'ko'), null); // never changes
    assert.equal(buildWord(word('a', 'a'.repeat(30), [['a'.repeat(30), '']]), 'en'), null); // too long to draw
    const messy = buildWord({ text: '왔어', dictionary_form: '오다', grammar: { conjugation: { base_meaning: 'to come to a place, or to arrive somewhere from somewhere else', steps: [null, 'Take off 다', { step: 'past', form: '-왔-', piece: '-았-' }, { step: 'casual', form: '왔어 (casual)', piece: null }] } } }, 'ko');
    assert.equal(messy.frames.at(-1).form, '왔어');
    assert.equal(messy.frames[0].meaning, 'to come to a place');
});

test('syllables split and join', () => {
    ['왔', '닭', '쐐', '의', '가'].forEach((ch) => {
        const s = splitSyllable(ch);
        assert.equal(joinSyllable(s.cho, s.jung, s.jong), ch);
    });
});

test('a casual word that only lacks respect is never crossed out', () => {
    const soft = [{ wrong: '갔어', fix: '가셨어', soft: true }];
    const plain = word('가다', '갔어', [['가', '다'], ['갔', '았', 'went'], ['갔어', '어', 'went (casual)']]);
    const respect = word('가다', '갔어', [['가', '다'], ['가시', '시'], ['가셨', '었'], ['가셨어', '어']]);
    const a = buildWord(plain, 'ko', soft);
    assert.deepEqual([a.frames.at(-1).form, a.instead], ['갔어', '']);
    const b = buildWord(respect, 'ko', soft);
    assert.deepEqual([b.frames.at(-1).form, b.instead, b.soft], ['가셨어', '갔어', true]);
});
