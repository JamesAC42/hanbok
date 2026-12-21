// Spot illustrations for hub section headers (public/images/topics/<name>.webp).
// Same flat style as the /learn topic art. Keyed by hub, then category key.
export const SPOT_ART = {
    phrases: {
        reaction: 'reaction', people: 'people', love: 'love', drama: 'drama',
        everyday: 'everyday', slang: 'slang', internet: 'internet', food: 'food',
    },
    howToSay: {
        greetings: 'greetings', polite: 'politeness', questions: 'questions', feelings: 'feelings',
        love: 'love', celebrate: 'celebrate', people: 'people', reactions: 'reaction',
        travel: 'travel', everyday: 'everyday', words: 'words',
    },
    grammar: {
        endings: 'politeness', linking: 'linking', expressing: 'expressing', helpers: 'verbs',
        quoting: 'quoting', particles: 'basics', words: 'vocab',
    },
    jaPhrases: {
        everyday: 'everyday', reaction: 'reaction', people: 'ja-people', love: 'love',
        anime: 'anime', food: 'ja-food',
    },
    zhPhrases: {
        everyday: 'everyday', reaction: 'reaction', people: 'people', love: 'love',
        drama: 'drama', internet: 'internet', food: 'celebrate',
    },
    jaGrammar: {
        particles: 'ja-particles', forms: 'ja-forms', helpers: 'ja-helpers', linking: 'ja-linking',
        expressing: 'ja-expressing', endings: 'ja-endings',
    },
};

export function spotArt(hub, key) {
    const name = SPOT_ART[hub]?.[key];
    return name ? `/images/topics/${name}.webp` : null;
}
