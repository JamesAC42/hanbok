// Korean word lists ("korean swear words", "days of the week in korean"). Each entry in
// lists.json is one page at /korean-words/<slug>; the JSON shape is documented in README.md here.
import data from './lists.json';
import { getPhrase } from '@/content/phrases';
import { getSaying } from '@/content/how-to-say';

// Example chips arrive as [[{ t, g, p?, base? }]]; <Example> wants [{ parts: [{ t, g, particle?, base? }] }].
const toWords = (chips) => chips.map((word) => ({
    parts: word.map(({ t, g, p, base }) => ({ t, g, ...(p && { particle: true }), ...(base && { base }) })),
}));

export const wordLists = data.map((entry) => ({
    ...entry,
    examples: entry.examples.map((ex) => ({ ...ex, words: toWords(ex.chips) })),
    sections: entry.sections.map((s) => ({
        ...s,
        words: s.words.map((w) => ({
            ...w,
            phrase: (w.phrase && getPhrase(w.phrase)) || null,
            saying: (w.saying && getSaying(w.saying)) || null,
        })),
    })),
    sayings: (entry.sayings || []).map(getSaying).filter(Boolean),
}));

const bySlug = new Map(wordLists.map((l) => [l.slug, l]));

export const getWordList = (slug) => bySlug.get(slug) || null;

export const wordListHref = (list) => `/korean-words/${list.slug}`;
