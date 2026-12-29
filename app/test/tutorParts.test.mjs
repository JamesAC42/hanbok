import test from 'node:test';
import assert from 'node:assert/strict';
import { PART_KINDS, isWordOf, joiner, readPart, splitReply, tightenChange } from '../src/lib/tutorParts.js';

const block = (o) => `\`\`\`part\n${typeof o === 'string' ? o : JSON.stringify(o)}\n\`\`\``;
const good = {
    sentence: { kind: 'sentence', en: 'I eat.', words: [{ t: '밥을', m: 'rice' }, { t: '먹어요.', m: 'eat' }] },
    tone: { kind: 'tone', en: 'Hi', levels: [{ who: 'A friend', t: '안녕' }, { who: 'A boss', t: '안녕하십니까' }] },
    compare: { kind: 'compare', items: [{ form: '은', when: 'topic', t: '저**는**' }, { form: '이', when: 'subject', t: '제**가**' }] },
    check: { kind: 'check', ask: 'Which fits?', q: '학생___ 왔어요.', options: ['이', '가'], answer: 0, why: ['yes', 'no'] },
    build: { kind: 'build', en: 'I study at home.', tiles: ['저는', '집에서', '공부해요.'], also: [['집에서', '저는', '공부해요.'], ['다른', '말', '이에요']] },
    write: { kind: 'write', ask: 'Write about your day.' },
    fix: { kind: 'fix', en: 'I met a friend.', parts: ['친구', { was: '을', now: '를', why: 'vowel' }, ' 만났어요.'] },
    words: { kind: 'words', items: [{ t: '눈치', m: 'reading the room' }] },
    next: { kind: 'next', asks: ['Why?', 'When?'] },
};

test('every kind of part reads from a well-formed block', () => {
    assert.deepEqual(PART_KINDS.sort(), Object.keys(good).sort());
    for (const [kind, data] of Object.entries(good)) assert.equal(readPart(JSON.stringify(data))?.kind, kind);
});

test('a reply splits into its words and its parts, in order', () => {
    const pieces = splitReply(`Use 를.\n\n${block(good.fix)}\n\nNow you.\n\n${block(good.write)}`);
    assert.deepEqual(pieces.map((p) => p.part?.kind || p.text), ['Use 를.', 'fix', 'Now you.', 'write']);
});

test('a broken part is left out and never shown as raw JSON', () => {
    const bad = ['{"kind":"check"', { kind: 'poem', t: 'x' }, { ...good.check, answer: 5 }, { ...good.check, options: ['이', '이'] }, { ...good.build, tiles: ['하나'] }, 'null'];
    for (const b of bad) assert.deepEqual(splitReply(`Hello.\n${block(b)}\nBye.`).map((p) => p.text), ['Hello.', 'Bye.']);
    // Cut off by the model's length limit.
    assert.deepEqual(splitReply(`Hello.\n\`\`\`part\n{"kind":"sent`).map((p) => p.text), ['Hello.']);
});

test('an old reply without parts is untouched, code blocks included', () => {
    const old = '## Rule\n\nText\n\n```\ncode\n```';
    assert.deepEqual(splitReply(old), [{ type: 'text', text: old }]);
});

test('while a reply streams in, no piece of a part flashes up as text', () => {
    const full = `Use 를.\n\n${block(good.check)}\n\nGood luck.`;
    for (let i = 1; i <= full.length; i += 1) {
        const shown = splitReply(full.slice(0, i), { streaming: true }).filter((p) => p.type === 'text').map((p) => p.text).join(' ');
        assert.doesNotMatch(shown, /`|\{|kind/, `at ${i}`);
    }
    assert.equal(splitReply('```part\n{"kind":"tone","en', { streaming: true })[0].kind, 'tone');
});

test('another word order only counts when it uses the same tiles', () => {
    assert.deepEqual(readPart(JSON.stringify(good.build)).also, [['집에서', '저는', '공부해요.']]);
});

test('a correction keeps the sentence exact and marks only what changed', () => {
    const { parts } = readPart(JSON.stringify({ kind: 'fix', parts: ['저는 어제 영화', { was: '를 봐요.', now: '를 봤어요.', why: 'past' }] }));
    assert.deepEqual(parts, ['저는 어제 영화', '를 ', { was: '봐요', now: '봤어요', why: 'past' }, '.']);
    for (const c of [{ was: '을', now: '를' }, { was: '', now: ' 좀' }, { was: ' 는', now: '' }, { was: '갔 어요', now: '갔어요' }, { was: '안 가요!', now: '안 갔어요!' }]) {
        const out = tightenChange({ ...c, why: '' });
        const side = (k) => out.map((p) => (typeof p === 'string' ? p : p[k])).join('');
        assert.equal(side('was'), c.was);
        assert.equal(side('now'), c.now);
    }
});

test('Japanese and Chinese words join without spaces', () => {
    assert.equal(joiner('ja'), '');
    assert.equal(joiner('zh-TW'), '');
    assert.equal(joiner('ko'), ' ');
});

test('a saved word keeps its sentence only when it is in it', () => {
    const sentence = { text: '오늘 날씨가 정말 좋네요.', analysis: { components: [{ text: '좋네요', dictionary_form: '좋다' }] } };
    assert.equal(isWordOf('날씨', sentence), true);
    assert.equal(isWordOf('좋다', sentence), true);
    assert.equal(isWordOf('눈치', sentence), false);
    assert.equal(isWordOf('날씨', null), false);
});
