// Sentences shown already broken down at the top of the ad landing pages.
// Each one matches a Reddit ad, so the page continues the ad that was clicked
// (pick one with ?ex=<key> or a utm_content that contains the key).
// Parts: { t, g, particle?, base? }. Punctuation is its own part and is shown plain.
// Review every Korean and Japanese line by hand before changing it.

export const KO_PRESETS = [
    {
        key: 'slang',
        label: 'Slang',
        sentence: '어제 간 식당 진짜 존맛이었어 ㅋㅋ',
        en: 'The restaurant I went to yesterday was insanely good lol',
        words: [
            { r: 'eoje', parts: [{ t: '어제', g: 'yesterday' }] },
            { r: 'gan', gloss: 'went to', parts: [{ t: '간', g: 'went to (describes 식당)', base: '가다' }] },
            { r: 'sikdang', parts: [{ t: '식당', g: 'restaurant' }] },
            { r: 'jinjja', parts: [{ t: '진짜', g: 'really' }] },
            {
                r: 'jonmasieosseo', gloss: 'was insanely good', tag: 'SLANG',
                parts: [{ t: '존맛', g: 'insanely tasty (slang)' }, { t: '이었어', g: 'was: past tense, casual', particle: true }],
            },
            { r: 'kk', gloss: 'lol', parts: [{ t: 'ㅋㅋ', g: 'lol (the sound of laughing)' }] },
        ],
        note: { ko: '존맛', text: 'is short for 존나 맛있다, "damn delicious." Say it to friends, not your boss.' },
    },
    {
        key: 'drama',
        label: 'Drama',
        sentence: '여보, 밥 먹었어?',
        en: 'Honey, did you eat?',
        words: [
            { r: 'yeobo', gloss: 'honey', parts: [{ t: '여보', g: 'honey (what spouses call each other)' }, { t: ',', g: '' }] },
            { r: 'bap', parts: [{ t: '밥', g: 'rice, a meal' }] },
            {
                r: 'meogeosseo', gloss: 'did you eat?',
                parts: [{ t: '먹', g: 'eat', base: '먹다' }, { t: '었어', g: 'past tense, casual', particle: true }, { t: '?', g: '' }],
            },
        ],
        note: { ko: '밥 먹었어?', text: 'is rarely about food. Koreans ask it the way you would ask "how are you doing?"' },
    },
    {
        key: 'feelings',
        label: 'K-pop',
        sentence: '너무 보고 싶었어',
        en: 'I missed you so much',
        words: [
            { r: 'neomu', parts: [{ t: '너무', g: 'so much, too' }] },
            { r: 'bogo', gloss: 'see', parts: [{ t: '보', g: 'see', base: '보다' }, { t: '고', g: 'links to 싶다', particle: true }] },
            { r: 'sipeosseo', gloss: 'wanted to', parts: [{ t: '싶', g: 'want to', base: '싶다' }, { t: '었어', g: 'past tense, casual', particle: true }] },
        ],
        note: { ko: '보고 싶다', text: 'is literally "want to see." It is how Koreans say "I miss you."' },
    },
];

export const JA_PRESETS = [
    {
        key: 'movie',
        label: 'Invite',
        sentence: '明日、一緒に映画を見に行かない？',
        en: 'Want to go see a movie together tomorrow?',
        words: [
            { r: 'ashita', parts: [{ t: '明日', g: 'tomorrow' }, { t: '、', g: '' }] },
            { r: 'issho ni', gloss: 'together', parts: [{ t: '一緒', g: 'together' }, { t: 'に', g: 'turns it into an adverb', particle: true }] },
            { r: 'eiga', parts: [{ t: '映画', g: 'movie' }] },
            { r: 'o', gloss: '(object)', parts: [{ t: 'を', g: 'object marker', particle: true }] },
            { r: 'mi ni', gloss: 'to see', parts: [{ t: '見', g: 'see', base: '見る' }, { t: 'に', g: 'in order to', particle: true }] },
            {
                r: 'ikanai?', gloss: "won't you go?",
                parts: [{ t: '行か', g: 'go', base: '行く' }, { t: 'ない', g: 'not (casual)', particle: true }, { t: '？', g: '' }],
            },
        ],
        note: { ko: '〜ない？', text: 'turns "not go" into a casual invite: "want to go?"' },
    },
    {
        key: 'anime',
        label: 'Anime',
        sentence: 'もう逃げないって決めたんだ',
        en: "I decided I won't run away anymore",
        words: [
            { r: 'mou', parts: [{ t: 'もう', g: 'anymore, already' }] },
            { r: 'nigenai', gloss: "won't run away", parts: [{ t: '逃げ', g: 'run away', base: '逃げる' }, { t: 'ない', g: 'not', particle: true }] },
            { r: 'tte', gloss: '(quote)', parts: [{ t: 'って', g: 'casual quote marker: "that..."', particle: true }] },
            {
                r: 'kimetanda', gloss: 'I decided',
                parts: [{ t: '決め', g: 'decide', base: '決める' }, { t: 'た', g: 'past tense', particle: true }, { t: 'んだ', g: 'explains or stresses it', particle: true }],
            },
        ],
        note: { ko: '〜んだ', text: 'adds weight, like "I really did decide." Anime heroes say it a lot.' },
    },
];
