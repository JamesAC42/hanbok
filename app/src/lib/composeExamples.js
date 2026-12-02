// One worked example per language: a sentence, the particle a learner often gets
// wrong in it, and why. Shown in the Compose research card and the Compose
// announcement, so both always teach the same (checked) correction.
export const EXAMPLES = {
    ko: {
        native: 'I drink coffee.',
        lead: '저는 ', noun: '커피', after: ' 마셔요.',
        options: [
            { p: '가', note: '커피가 마셔요 means the coffee is doing the drinking.' },
            { p: '를', right: true, note: '를 marks the thing you drink.' },
            { p: '에', note: '에 marks a place or a time, so it doesn’t fit here.' },
        ],
        wrong: '가',
        why: '를 marks what you drink. 가 would make the coffee the drinker.',
    },
    ja: {
        native: 'I drink coffee.',
        lead: '私は', noun: 'コーヒー', after: '飲みます。',
        options: [
            { p: 'が', note: 'コーヒーが飲みます means the coffee is doing the drinking.' },
            { p: 'を', right: true, note: 'を marks the thing you drink.' },
            { p: 'に', note: 'に marks a place, a time or a direction, so it doesn’t fit here.' },
        ],
        wrong: 'が',
        why: 'を marks what you drink. が would make the coffee the drinker.',
    },
};

// null for a language without a checked example: callers leave the example out.
export const composeExample = (language) => EXAMPLES[language] || null;
