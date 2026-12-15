// "How to say X in Chinese" pages. Each entry in entries.json is one page at
// /chinese/how-to-say/<slug>; the JSON shape is documented in README.md here.
import data from './entries.json';

export const CATEGORIES = [
    { key: 'greetings', title: 'Hello and goodbye', dek: 'Nǐ hǎo, zàijiàn, wǎn ān: greetings for every time of day and every kind of person.' },
    { key: 'polite', title: 'Polite basics', dek: 'Thank you, sorry, excuse me and the other words you need on day one.' },
    { key: 'questions', title: 'Questions', dek: 'What are you doing, where are you, how old are you, and how to answer each one.' },
    { key: 'feelings', title: 'Feelings', dek: 'Say how you feel: happy, tired, hungry, missing someone.' },
    { key: 'love', title: 'Love and compliments', dek: 'From "I like you" to wǒ ài nǐ, and how to tell someone they look great.' },
    { key: 'celebrate', title: 'Wishes and celebrations', dek: 'Birthdays, Chinese New Year, toasts and good luck.' },
    { key: 'people', title: 'Family and people', dek: 'Mom, dad, friends, and the separate words for older and younger brothers and sisters.' },
    { key: 'reactions', title: 'Reactions', dek: 'Oh my god, really, no way: what to say when something happens.' },
    { key: 'travel', title: 'Eating out and getting around', dek: 'Ordering food, paying and finding the bathroom.' },
    { key: 'everyday', title: 'Everyday words', dek: 'Today, tomorrow, food, coffee, home and counting to ten.' },
    { key: 'words', title: 'Beautiful words', dek: 'Star, moon, dream, forever: words people look up for names, captions and tattoos.' },
];

// Example chips arrive as [[{ t, g, p?, r? }]], r being the pinyin of a part;
// <Example> wants [{ parts: [{ t, g, particle?, r? }] }] and shows r above the characters.
const toWords = (chips) => chips.map((word) => ({
    parts: word.map(({ t, g, p, base, r }) => ({ t, g, ...(p && { particle: true }), ...(base && { base }), ...(r && { r }) })),
}));

export const zhSayings = data.map((entry) => ({
    ...entry,
    examples: entry.examples.map((ex) => ({ ...ex, words: toWords(ex.chips) })),
}));

const bySlug = new Map(zhSayings.map((s) => [s.slug, s]));

export const getZhSaying = (slug) => bySlug.get(slug) || null;

export const zhSayingHref = (saying) => `/chinese/how-to-say/${saying.slug}`;
