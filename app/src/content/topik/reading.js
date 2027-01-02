// Original TOPIK-style reading practice (/topik-reading/level-<n>). Nothing here comes
// from a past paper. Chips use the same parts as the phrase pages: { t, g, p?, base? }.
import one from './reading-1.json';
import two from './reading-2.json';
import three from './reading-3.json';
import four from './reading-4.json';

const LEVELS = { 1: one, 2: two, 3: three, 4: four };

const toWords = (chips) => chips.map((word) => ({
    parts: word.map(({ t, g, p, base }) => ({ t, g, ...(p && { particle: true }), ...(base && { base }) })),
}));
const plain = (chips) => chips.map((word) => word.map((p) => p.t).join('')).join(' ');

export const passagesAtLevel = (level) => (LEVELS[level] || []).map((p) => ({
    ...p,
    sentences: p.sentences.map((s) => ({ words: toWords(s.chips), ko: plain(s.chips), en: s.en })),
}));
export const passageTotal = Object.values(LEVELS).flat().length;
