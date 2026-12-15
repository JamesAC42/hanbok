const test = require('node:test');
const assert = require('node:assert');
const { normalize, exactMatch, anchorErrors, cleanResult } = require('../compose/grade');
const { toGeminiSchema } = require('../compose/llm');
const { cleanItem } = require('../compose/prompts');

test('normalize ignores spaces, punctuation and case', () => {
    assert.strictEqual(normalize(' 오늘 날씨가 좋네요. '), normalize('오늘날씨가좋네요'));
    assert.strictEqual(normalize('Hello, World!'), 'helloworld');
});

test('exactMatch finds a reference regardless of punctuation', () => {
    assert.strictEqual(exactMatch('어제 도서관에 갔어요', ['어제 도서관에 갔어요.', '어제 도서관 갔어요.']), '어제 도서관에 갔어요.');
    assert.strictEqual(exactMatch('어제 도서관을 갔어요', ['어제 도서관에 갔어요.']), null);
    assert.strictEqual(exactMatch('   ', ['']), null);
});

test('anchorErrors pins repeated words to the right occurrence', () => {
    const answer = '책을 사고 책을 읽어요';
    const out = anchorErrors(answer, [{ wrong: '책을' }, { wrong: '책을' }, { wrong: '없는말' }]);
    assert.deepStrictEqual(out.map((e) => [e.start, e.end]), [[0, 2], [6, 8], [null, null]]);
});

test('cleanResult numbers mistakes in reading order and drops overlaps', () => {
    const answer = '나는 공부하러 카페가 가요';
    const r = cleanResult({
        verdict: 'close', score: 78.4, headline: 'Nearly', summary: '', meaning: { ok: true, note: '' },
        naturalness: { rating: 9, label: 'x', note: '' },
        errors: [
            { wrong: '카페가', fix: '카페에', type: 'particle', severity: 'error', explanation: '' },
            { wrong: '나는', fix: '저는', type: 'politeness', severity: 'style', explanation: '' },
            { wrong: '카페', fix: '커피숍', type: 'word_choice', severity: 'style', explanation: '' },
        ],
        corrected: '나는 공부하러 카페에 가요', natural: '공부하러 카페에 가요.', natural_romanization: '', alternatives: ['a', 'b', 'c'], nailed: [],
    }, answer);
    assert.strictEqual(r.score, 78);
    assert.strictEqual(r.naturalness.rating, 5);
    assert.deepStrictEqual(r.errors.map((e) => [e.n, e.wrong, e.start]), [[1, '나는', 0], [2, '카페가', 8], [3, '카페', null]]);
    assert.strictEqual(r.alternatives.length, 2);
});

test('toGeminiSchema strips additionalProperties at every depth', () => {
    const s = toGeminiSchema({ type: 'object', additionalProperties: false, properties: { a: { type: 'array', items: { type: 'object', additionalProperties: false, properties: {} } } } });
    assert.ok(!JSON.stringify(s).includes('additionalProperties'));
});

test('cleanItem trims and caps generated exercises', () => {
    const it = cleanItem({ native: ' Hi ', context: 'friend', references: ['a', '', 'b', 'c', 'd'], focus: ['x', 'y', 'z'], hints: [{ word: 'w', meaning: 'm' }, { meaning: 'no word' }] });
    assert.deepStrictEqual(it, { native: 'Hi', context: 'friend', references: ['a', 'b', 'c'], focus: ['x', 'y'], hints: [{ word: 'w', meaning: 'm' }] });
});

test('new sets are told what the learner already had, and repeats are spotted', () => {
    const { setUser, sameSentence } = require('../compose/prompts');
    const text = setUser({ count: 8, words: [], grammar: [], weak: [], source: 'level', recent: ['I have to return this library book today.'] });
    assert.match(text, /already had/);
    assert.match(text, /return this library book/);
    assert.doesNotMatch(setUser({ count: 8, words: [], grammar: [], weak: [], source: 'level' }), /already had/);
    assert.strictEqual(sameSentence('I have to return this library book today.'), sameSentence('  i have to return this library book today'));
    assert.notStrictEqual(sameSentence('I have to return this book today.'), sameSentence('I have to return this library book today.'));
});

test('starters: one a day per language, answers kept off the Home card', () => {
    const { STARTERS, starterItem, starterOfDay } = require('../compose/seeds');
    const DAY = 24 * 60 * 60 * 1000;
    for (const [lang, list] of Object.entries(STARTERS)) {
        assert.strictEqual(new Set(list.map((s) => s.key)).size, list.length);
        for (const s of list) {
            const item = cleanItem(starterItem(lang, 'en', s.key));
            // Nothing is cut by the caps that generated sentences go through.
            assert.strictEqual(item.native, s.native);
            assert.deepStrictEqual(item.references, s.references);
            assert.deepStrictEqual(item.hints, s.hints);
            assert.ok(item.references.length >= 2);
        }
        const seen = new Set(list.map((_, i) => starterOfDay(lang, 'en', i * DAY).key));
        assert.strictEqual(seen.size, list.length);
    }
    const card = starterOfDay('ko', 'en', 0);
    assert.deepStrictEqual(Object.keys(card).sort(), ['hints', 'key', 'native']);
    assert.strictEqual(starterOfDay('ko', 'es'), null);
    assert.strictEqual(starterOfDay('fr', 'en'), null);
    assert.strictEqual(starterItem('ko', 'en', 'nope'), null);
    assert.strictEqual(starterItem('ko', 'en', 'toString'), null);

    // For people who wrote before: today's starter unless they have had it, then the next one, then nothing.
    const { starterNotSeen } = require('../compose/seeds');
    const today = starterOfDay('ko', 'en', 0);
    assert.strictEqual(starterNotSeen('ko', 'en', [], 0).key, today.key);
    const other = starterNotSeen('ko', 'en', [today.native], 0);
    assert.ok(other && other.key !== today.key);
    assert.deepStrictEqual(Object.keys(other).sort(), ['hints', 'key', 'native']);
    assert.strictEqual(starterNotSeen('ko', 'en', STARTERS.ko.map((s) => s.native), 0), null);
    assert.strictEqual(starterNotSeen('fr', 'en', [], 0), null);
});
