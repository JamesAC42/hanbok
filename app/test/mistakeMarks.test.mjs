import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usableMistakes, markParts, reviewWriting, mistakesForBuild } from '../src/lib/mistakeMarks.js';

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

// Asked for mistakes, the model also adds respect to casual lines about elders.
const review = (original, corrected, ...pairs) => reviewWriting({ original, corrected, mistakes: pairs.map(([wrong, fix]) => ({ wrong, fix, why: 'x' })) }, 'ko');
const wrongs = (r) => r.mistakes.map((m) => m.wrong);

test('a casual line that only lacks respect gets a suggestion, not a mistake', () => {
    for (const [original, corrected, ...pairs] of [
        ['아버지 회사 갔어', '아버지 회사 가셨어', ['갔어', '가셨어']],
        ['할머니가 김치 줬어.', '할머니께서 김치 주셨어.', ['할머니가', '할머니께서'], ['줬어', '주셨어']],
        ['할머니한테 선물 줬어', '할머니께 선물 드렸어', ['할머니한테', '할머니께'], ['줬어', '드렸어']],
        ['할아버지가 술 마셨어', '할아버지께서 술 드셨어', ['할아버지가', '할아버지께서'], ['마셨어', '드셨어']],
        ['선생님이 책 읽고 있어', '선생님이 책 읽고 계셔', ['읽고 있어', '읽고 계셔']],
        ['선생님 왔어?', '선생님 오셨어요?', ['왔어', '오셨어요']],
        ['할머니가 산 옷 예쁘다', '할머니께서 사신 옷 예쁘다', ['산', '사신'], ['할머니가', '할머니께서']],
        ['교수님 오늘 기분 좋아 보여', '교수님 오늘 기분 좋아 보여요', ['보여', '보여요']],
    ]) {
        const r = review(original, corrected, ...pairs);
        assert.deepEqual(wrongs(r), [], original);
        assert.equal(r.respectful.text, corrected);
        assert.equal(r.respectful.why.length, pairs.length);
    }
});

test('real mistakes stay mistakes, even when the fix is respectful too', () => {
    for (const [original, corrected, ...pairs] of [
        // a polite line, or one that mixes levels
        ['할머니가 지금 집에 있어요.', '할머니께서 지금 집에 계세요.', ['할머니가', '할머니께서'], ['있어요', '계세요']],
        ['저는 할머니한테 선물 줬어', '저는 할머니께 선물 드렸어요', ['할머니한테', '할머니께'], ['줬어', '드렸어요']],
        ['할머니께서 밥 먹었어', '할머니께서 진지 드셨어', ['밥 먹었어', '진지 드셨어']],
        ['선생님께 책 줬어', '선생님께 책 드렸어', ['줬어', '드렸어']],
        // spelling, particle, tense or verb is off
        ['할머니가 밥 먹았어', '할머니께서 진지 드셨어', ['먹았어', '드셨어']],
        ['할아버지가 텔레비전을 봐았어', '할아버지가 텔레비전을 보셨어', ['봐았어', '보셨어']],
        ['할머니가 지금 자아', '할머니가 지금 주무셔', ['자아', '주무셔']],
        ['교수님이 질문을 묻었어', '교수님이 질문을 물으셨어', ['묻었어', '물으셨어']],
        ['할머니가 떡을 만들었써', '할머니가 떡을 만드셨어', ['만들었써', '만드셨어']],
        ['할아버지를 집에 있어', '할아버지께서 집에 계셔', ['할아버지를', '할아버지께서'], ['있어', '계셔']],
        ['선생님이 내일 학교에 왔어', '선생님이 내일 학교에 오셔', ['왔어', '오셔']],
        ['할머니가 의자에 안았어', '할머니가 의자에 앉으셨어', ['안았어', '앉으셨어']],
        ['선생님이 우리한테 역사를 배웠어', '선생님이 우리한테 역사를 가르치셨어', ['배웠어', '가르치셨어']],
    ]) {
        const r = review(original, corrected, ...pairs);
        assert.deepEqual(wrongs(r), pairs.map(([w]) => w), original);
        assert.equal(r.corrected, corrected);
        assert.equal(r.respectful, null);
    }
});

test('a real mistake beside a respectful fix is the only one listed', () => {
    const r = review('할머니는 커피을 마셨어', '할머니는 커피를 드셨어', ['커피을', '커피를'], ['마셨어', '드셨어']);
    assert.deepEqual(wrongs(r), ['커피을']);
    assert.equal(r.corrected, '할머니는 커피를 마셨어');
    assert.equal(r.respectful.text, '할머니는 커피를 드셨어');
});

test('the reasons read as a suggestion', () => {
    const why = (text) => reviewWriting({ original: '아버지 회사 갔어', corrected: '아버지 회사 가셨어', mistakes: [{ wrong: '갔어', fix: '가셨어', why: text }] }, 'ko').respectful.why[0];
    assert.equal(why('Since he is your father, you should add -시- to show respect.'), 'Since he is your father, you can add -시- to show respect.');
    assert.equal(why('The verb needs the honorific marker.'), 'The verb takes the honorific marker.');
    assert.equal(why('You should not use 갔어 here.'), 'You should not use 갔어 here.');
});

test('two options in one fix are not shown as a line', () => {
    const r = review('아빠 밥 먹었어?', '아빠, 밥 먹었어?', ['아빠 밥 먹었어?', '아빠, 진지 드셨어요? / 아빠, 식사하셨어요?']);
    assert.deepEqual([r.mistakes, r.respectful], [[], null]);
});

test('other languages and lines without mistakes are left alone', () => {
    const ja = { original: '先生が来た', corrected: '先生がいらっしゃった', mistakes: [{ wrong: '来た', fix: 'いらっしゃった' }] };
    assert.equal(reviewWriting(ja, 'ja').mistakes.length, 1);
    assert.deepEqual(reviewWriting({ original: '밥 먹었어', corrected: '' }, 'ko'), { mistakes: [], corrected: '', respectful: null });
    assert.deepEqual(reviewWriting(undefined, 'ko').mistakes, []);
});

test('the word build knows which fixes only add respect', () => {
    const s = { original: '할머니는 커피을 마셨어', corrected: '', mistakes: [{ wrong: '커피을', fix: '커피를' }, { wrong: '마셨어', fix: '드셨어' }] };
    assert.deepEqual(mistakesForBuild(s, 'ko').map((m) => !!m.soft), [false, true]);
});
