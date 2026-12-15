// "How to say X in Japanese" pages. Each entry in entries.json is one page at
// /japanese/how-to-say/<slug>; the JSON shape is documented in README.md here.
import data from './entries.json';
import { getJaPhrase } from '@/content/japanese-phrases';

export const CATEGORIES = [
    { key: 'greetings', title: 'Hello and goodbye', dek: 'Konnichiwa, ohayou, mata ne: greetings for every time of day and every kind of person.' },
    { key: 'polite', title: 'Polite basics', dek: 'Thank you, sorry, excuse me and the other words you need on day one.' },
    { key: 'questions', title: 'Questions', dek: 'What are you doing, where are you, how old are you, and how to answer each one.' },
    { key: 'feelings', title: 'Feelings', dek: 'Say how you feel: happy, tired, hungry, missing someone.' },
    { key: 'love', title: 'Love and compliments', dek: 'From "I like you" to "I love you", and why Japanese people rarely say aishiteru.' },
    { key: 'celebrate', title: 'Wishes and celebrations', dek: 'Birthdays, New Year, toasts and good luck.' },
    { key: 'people', title: 'Family and people', dek: 'Mom, dad, friends, and why your mom and someone else\'s mom get different words.' },
    { key: 'reactions', title: 'Reactions', dek: 'Oh my god, really, no way: what to say when something happens.' },
    { key: 'travel', title: 'Eating out and getting around', dek: 'Ordering food, paying and finding the bathroom.' },
    { key: 'everyday', title: 'Everyday words', dek: 'Today, tomorrow, food, coffee, home and school.' },
    { key: 'words', title: 'Beautiful words', dek: 'Star, moon, dream, forever: words people look up for names, captions and tattoos.' },
];

// Example chips arrive as [[{ t, g, p?, base?, r? }]]; <Example> wants [{ parts: [{ t, g, particle?, base?, r? }] }].
const toWords = (chips) => chips.map((word) => ({
    parts: word.map(({ t, g, p, base, r }) => ({ t, g, ...(p && { particle: true }), ...(base && { base }), ...(r && { r }) })),
}));

export const jaSayings = data.map((entry) => ({
    ...entry,
    examples: entry.examples.map((ex) => ({ ...ex, words: toWords(ex.chips) })),
    ways: entry.ways.map((w) => ({ ...w, phrase: (w.phrase && getJaPhrase(w.phrase)) || null })),
}));

const bySlug = new Map(jaSayings.map((s) => [s.slug, s]));

export const getJaSaying = (slug) => bySlug.get(slug) || null;

export const jaSayingHref = (saying) => `/japanese/how-to-say/${saying.slug}`;
