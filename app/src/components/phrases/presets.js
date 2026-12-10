// Shared by the Korean and Japanese phrase pages.

// Tab labels for the try card: the example's English, shortened.
const tabLabel = (en) => {
    const clean = en.replace(/[.!?]+$/, '');
    if (clean.length <= 26) return clean;
    const space = clean.lastIndexOf(' ', 24);
    return `${clean.slice(0, space > 10 ? space : 24)}…`;
};

// The page's example lines become the try card's tabs. Japanese has no spaces between words.
export const phrasePresets = (examples = [], lang = 'ko') => examples
    .filter((ex) => ex?.words?.length)
    .map((ex, i) => ({
        key: `ex${i + 1}`,
        label: tabLabel(ex.en),
        sentence: ex.words.map((w) => w.parts.map((part) => part.t).join('')).join(lang === 'ja' ? '' : ' '),
        en: ex.en,
        context: ex.context,
        words: ex.words,
    }));

// Open on the richest example: the one with the most words to tap through.
export const richest = (presets) => presets.reduce((best, pr, i) => (pr.words.length > presets[best].words.length ? i : best), 0);

// The easiest line to hear after the word on its own: the one with the fewest words.
export const shortest = (presets) => (presets.length
    ? presets.reduce((best, pr) => (pr.words.length < best.words.length ? pr : best))
    : undefined);

// The answer shown after the "who can you say it to?" check.
const WHY = {
    casual: (w) => `${w} is casual. Use it with close friends and people younger than you.`,
    polite: (w) => `${w} is polite, so it is safe with most people.`,
    formal: (w) => `${w} is formal. It fits strangers, work and customers, and it is never rude.`,
    any: (w) => `${w} works in most situations.`,
    rude: (w) => `${w} is rude. You hear it in anime and fights, but saying it to someone can easily offend.`,
};
export const whyFor = (word, register) => (WHY[register] || WHY.any)(word);
