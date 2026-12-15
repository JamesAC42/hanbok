// Japanese word lists ("japanese numbers", "days of the week in japanese", "hiragana chart").
// Each entry in lists.json is one page at /japanese-words/<slug>; the JSON shape is in README.md here.
import data from './lists.json';
import { getJaPhrase } from '@/content/japanese-phrases';
import { getJaSaying } from '@/content/japanese-how-to-say';

// Example chips arrive as [[{ t, g, p?, base?, r? }]]; <Example> wants [{ parts: [{ t, g, particle?, base?, r? }] }].
const toWords = (chips) => chips.map((word) => ({
    parts: word.map(({ t, g, p, base, r }) => ({ t, g, ...(p && { particle: true }), ...(base && { base }), ...(r && { r }) })),
}));

export const jaWordLists = data.map((entry) => ({
    ...entry,
    examples: entry.examples.map((ex) => ({ ...ex, words: toWords(ex.chips) })),
    sections: entry.sections.map((s) => ({
        ...s,
        words: s.words.map((w) => ({
            ...w,
            phrase: (w.phrase && getJaPhrase(w.phrase)) || null,
            saying: (w.saying && getJaSaying(w.saying)) || null,
        })),
    })),
    sayings: (entry.sayings || []).map(getJaSaying).filter(Boolean),
}));

const bySlug = new Map(jaWordLists.map((l) => [l.slug, l]));

export const getJaWordList = (slug) => bySlug.get(slug) || null;

export const jaWordListHref = (list) => `/japanese-words/${list.slug}`;
