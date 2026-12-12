// Eight everyday words per study language, used by the empty Review page:
// the first three play in the "try a card" preview, and "Add starter words"
// saves all eight through the normal /api/words path.
// `ex` is a short sentence shown on the back of a preview card, like the
// sentence a real card shows from where it was saved.

const STARTER = {
    ko: [
        { w: '먹다', m: 'to eat', ex: '같이 밥 먹을래요?', exM: 'Want to eat together?' },
        { w: '친구', m: 'friend', ex: '제 친구예요.', exM: 'This is my friend.' },
        { w: '괜찮아요', m: "it's okay", ex: '진짜 괜찮아요.', exM: "It's really okay." },
        { w: '안녕하세요', m: 'hello' },
        { w: '감사합니다', m: 'thank you' },
        { w: '물', m: 'water' },
        { w: '좋아하다', m: 'to like' },
        { w: '오늘', m: 'today' },
    ],
    ja: [
        { w: '食べる', r: 'たべる', m: 'to eat', ex: '一緒に食べよう。', exM: "Let's eat together." },
        { w: '友達', r: 'ともだち', m: 'friend', ex: '私の友達です。', exM: 'This is my friend.' },
        { w: '大丈夫', r: 'だいじょうぶ', m: "it's okay", ex: '本当に大丈夫だよ。', exM: "It's really okay." },
        { w: 'こんにちは', m: 'hello' },
        { w: 'ありがとう', m: 'thank you' },
        { w: '水', r: 'みず', m: 'water' },
        { w: '好き', r: 'すき', m: 'to like' },
        { w: '今日', r: 'きょう', m: 'today' },
    ],
    zh: [
        { w: '吃', m: 'to eat', ex: '我们一起吃饭吧。', exM: "Let's eat together." },
        { w: '朋友', m: 'friend', ex: '这是我的朋友。', exM: 'This is my friend.' },
        { w: '没关系', m: "it's okay", ex: '真的没关系。', exM: "It's really okay." },
        { w: '你好', m: 'hello' },
        { w: '谢谢', m: 'thank you' },
        { w: '水', m: 'water' },
        { w: '喜欢', m: 'to like' },
        { w: '今天', m: 'today' },
    ],
    'zh-TW': [
        { w: '吃', m: 'to eat', ex: '我們一起吃飯吧。', exM: "Let's eat together." },
        { w: '朋友', m: 'friend', ex: '這是我的朋友。', exM: 'This is my friend.' },
        { w: '沒關係', m: "it's okay", ex: '真的沒關係。', exM: "It's really okay." },
        { w: '你好', m: 'hello' },
        { w: '謝謝', m: 'thank you' },
        { w: '水', m: 'water' },
        { w: '喜歡', m: 'to like' },
        { w: '今天', m: 'today' },
    ],
    es: [
        { w: 'comer', m: 'to eat' }, { w: 'amigo', m: 'friend' }, { w: 'está bien', m: "it's okay" },
        { w: 'hola', m: 'hello' }, { w: 'gracias', m: 'thank you' }, { w: 'agua', m: 'water' },
        { w: 'gustar', m: 'to like' }, { w: 'hoy', m: 'today' },
    ],
    fr: [
        { w: 'manger', m: 'to eat' }, { w: 'ami', m: 'friend' }, { w: 'ça va', m: "it's okay" },
        { w: 'bonjour', m: 'hello' }, { w: 'merci', m: 'thank you' }, { w: 'eau', m: 'water' },
        { w: 'aimer', m: 'to like, to love' }, { w: "aujourd'hui", m: 'today' },
    ],
    de: [
        { w: 'essen', m: 'to eat' }, { w: 'Freund', m: 'friend' }, { w: 'schon gut', m: "it's okay" },
        { w: 'hallo', m: 'hello' }, { w: 'danke', m: 'thank you' }, { w: 'Wasser', m: 'water' },
        { w: 'mögen', m: 'to like' }, { w: 'heute', m: 'today' },
    ],
    it: [
        { w: 'mangiare', m: 'to eat' }, { w: 'amico', m: 'friend' }, { w: 'va bene', m: "it's okay" },
        { w: 'ciao', m: 'hello' }, { w: 'grazie', m: 'thank you' }, { w: 'acqua', m: 'water' },
        { w: 'piacere', m: 'to like' }, { w: 'oggi', m: 'today' },
    ],
    nl: [
        { w: 'eten', m: 'to eat' }, { w: 'vriend', m: 'friend' }, { w: 'geen probleem', m: 'no problem' },
        { w: 'hallo', m: 'hello' }, { w: 'dank je', m: 'thank you' }, { w: 'water', m: 'water' },
        { w: 'houden van', m: 'to love' }, { w: 'vandaag', m: 'today' },
    ],
    ru: [
        { w: 'есть', m: 'to eat' }, { w: 'друг', m: 'friend' }, { w: 'всё хорошо', m: "it's okay" },
        { w: 'привет', m: 'hello' }, { w: 'спасибо', m: 'thank you' }, { w: 'вода', m: 'water' },
        { w: 'любить', m: 'to love' }, { w: 'сегодня', m: 'today' },
    ],
    tr: [
        { w: 'yemek', m: 'to eat' }, { w: 'arkadaş', m: 'friend' }, { w: 'sorun değil', m: "it's okay" },
        { w: 'merhaba', m: 'hello' }, { w: 'teşekkürler', m: 'thank you' }, { w: 'su', m: 'water' },
        { w: 'sevmek', m: 'to love' }, { w: 'bugün', m: 'today' },
    ],
    id: [
        { w: 'makan', m: 'to eat' }, { w: 'teman', m: 'friend' }, { w: 'tidak apa-apa', m: "it's okay" },
        { w: 'halo', m: 'hello' }, { w: 'terima kasih', m: 'thank you' }, { w: 'air', m: 'water' },
        { w: 'suka', m: 'to like' }, { w: 'hari ini', m: 'today' },
    ],
    vi: [
        { w: 'ăn', m: 'to eat' }, { w: 'bạn', m: 'friend' }, { w: 'không sao', m: "it's okay" },
        { w: 'xin chào', m: 'hello' }, { w: 'cảm ơn', m: 'thank you' }, { w: 'nước', m: 'water' },
        { w: 'thích', m: 'to like' }, { w: 'hôm nay', m: 'today' },
    ],
    hi: [
        { w: 'खाना', m: 'to eat' }, { w: 'दोस्त', m: 'friend' }, { w: 'कोई बात नहीं', m: "it's okay" },
        { w: 'नमस्ते', m: 'hello' }, { w: 'धन्यवाद', m: 'thank you' }, { w: 'पानी', m: 'water' },
        { w: 'पसंद करना', m: 'to like' }, { w: 'आज', m: 'today' },
    ],
};

export function starterLanguage(language) {
    return STARTER[language] ? language : 'ko';
}

export function starterWords(language) {
    return STARTER[starterLanguage(language)];
}
