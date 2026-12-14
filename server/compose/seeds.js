// Starter sentences for the "try one" card on Home: a sentence the learner can
// answer before they have opened Compose. Each one becomes the first sentence
// of a normal set (source "level", beginner), so it is graded, counted and
// reviewed like any other. Written by hand and checked, English source only.
const STARTERS = {
    ko: [
        {
            key: 'coffee',
            native: 'I drink coffee every morning.',
            references: ['저는 매일 아침 커피를 마셔요.', '매일 아침 커피를 마셔요.', '저는 아침마다 커피를 마셔요.'],
            focus: ['를'],
            hints: [{ word: '매일 아침', meaning: 'every morning' }, { word: '커피', meaning: 'coffee' }, { word: '마시다', meaning: 'to drink' }],
        },
        {
            key: 'korea',
            native: 'I want to go to Korea.',
            references: ['한국에 가고 싶어요.', '저는 한국에 가고 싶어요.', '한국에 가고 싶습니다.'],
            focus: ['-고 싶다'],
            hints: [{ word: '한국', meaning: 'Korea' }, { word: '가다', meaning: 'to go' }, { word: '-고 싶다', meaning: 'to want to' }],
        },
        {
            key: 'weekend',
            native: 'What are you doing this weekend?',
            references: ['이번 주말에 뭐 해요?', '이번 주말에 뭐 할 거예요?', '이번 주말에 무엇을 해요?'],
            focus: ['에'],
            hints: [{ word: '이번 주말', meaning: 'this weekend' }, { word: '뭐', meaning: 'what' }, { word: '하다', meaning: 'to do' }],
        },
        {
            key: 'food',
            native: 'This food is really delicious.',
            references: ['이 음식은 정말 맛있어요.', '이 음식 진짜 맛있어요.', '이 음식이 정말 맛있어요.'],
            focus: ['맛있다'],
            hints: [{ word: '이 음식', meaning: 'this food' }, { word: '정말', meaning: 'really' }, { word: '맛있다', meaning: 'to be delicious' }],
        },
        {
            key: 'movie',
            native: 'I watched a movie with my friend yesterday.',
            references: ['어제 친구랑 영화를 봤어요.', '저는 어제 친구하고 영화를 봤어요.', '어제 친구와 영화를 봤어요.'],
            focus: ['-았/었어요'],
            hints: [{ word: '어제', meaning: 'yesterday' }, { word: '친구', meaning: 'friend' }, { word: '영화를 보다', meaning: 'to watch a movie' }],
        },
    ],
    ja: [
        {
            key: 'coffee',
            native: 'I drink coffee every morning.',
            references: ['毎朝コーヒーを飲みます。', '私は毎朝コーヒーを飲みます。', '毎朝コーヒーを飲む。'],
            focus: ['を'],
            hints: [{ word: '毎朝', meaning: 'every morning' }, { word: 'コーヒー', meaning: 'coffee' }, { word: '飲む', meaning: 'to drink' }],
        },
        {
            key: 'japan',
            native: 'I want to go to Japan.',
            references: ['日本に行きたいです。', '日本へ行きたいです。', '日本に行きたい。'],
            focus: ['〜たい'],
            hints: [{ word: '日本', meaning: 'Japan' }, { word: '行く', meaning: 'to go' }, { word: '〜たい', meaning: 'to want to' }],
        },
        {
            key: 'weekend',
            native: 'What are you doing this weekend?',
            references: ['今週末は何をしますか。', '今週末、何をしますか。', '今週末は何するの？'],
            focus: ['何'],
            hints: [{ word: '今週末', meaning: 'this weekend' }, { word: '何', meaning: 'what' }, { word: 'する', meaning: 'to do' }],
        },
        {
            key: 'food',
            native: 'This food is really delicious.',
            references: ['この料理は本当においしいです。', 'この食べ物は本当においしいです。', 'この料理、本当においしい。'],
            focus: ['おいしい'],
            hints: [{ word: 'この料理', meaning: 'this food, this dish' }, { word: '本当に', meaning: 'really' }, { word: 'おいしい', meaning: 'delicious' }],
        },
        {
            key: 'movie',
            native: 'I watched a movie with my friend yesterday.',
            references: ['昨日友達と映画を見ました。', '昨日、友達と映画を観ました。', '私は昨日友達と映画を見ました。'],
            focus: ['〜ました'],
            hints: [{ word: '昨日', meaning: 'yesterday' }, { word: '友達', meaning: 'friend' }, { word: '映画を見る', meaning: 'to watch a movie' }],
        },
    ],
};

const DAY_MS = 24 * 60 * 60 * 1000;
const listFor = (language, nativeLanguage) => (nativeLanguage === 'en' ? STARTERS[language] || [] : []);

// The full item (with reference answers) for a key, or null.
const starterItem = (language, nativeLanguage, key) => {
    const s = listFor(language, nativeLanguage).find((x) => x.key === key);
    if (!s) return null;
    return { native: s.native, context: '', references: s.references, focus: s.focus, hints: s.hints };
};

// What the Home card shows: one starter a day, no reference answers.
const starterOfDay = (language, nativeLanguage, now = Date.now()) => {
    const list = listFor(language, nativeLanguage);
    if (!list.length) return null;
    const s = list[Math.floor(now / DAY_MS) % list.length];
    return { key: s.key, native: s.native, hints: s.hints };
};

// For someone who has written before and has no set open: today's starter, or
// the next one along that they have not been given yet. null once they have had all of them.
const starterNotSeen = (language, nativeLanguage, seenNatives = [], now = Date.now()) => {
    const list = listFor(language, nativeLanguage);
    const seen = new Set(seenNatives);
    const from = Math.floor(now / DAY_MS);
    for (let i = 0; i < list.length; i++) {
        const s = list[(from + i) % list.length];
        if (!seen.has(s.native)) return { key: s.key, native: s.native, hints: s.hints };
    }
    return null;
};

module.exports = { STARTERS, starterItem, starterOfDay, starterNotSeen };
