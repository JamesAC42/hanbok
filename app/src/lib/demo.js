// Turns a content page's example sentences into presets for <LiveDemo>.
// Korean words are joined with spaces; Japanese has none between words.
export function demoFromExamples(examples = [], { lang = 'ko', count = 1 } = {}) {
    const joiner = lang === 'ja' ? '' : ' ';
    return examples.filter((ex) => ex?.words?.length).slice(0, count).map((ex, i) => ({
        key: `ex${i + 1}`,
        label: `Example ${i + 1}`,
        sentence: ex.words.map((w) => w.parts.map((p) => p.t).join('')).join(joiner),
        en: ex.en,
        context: ex.context,
        words: ex.words,
    }));
}
