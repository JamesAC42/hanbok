// Builds the short quiz at the end of a song page from its key words (see
// buildStudyNotes): "What does X mean?" with the right meaning and three
// meanings of other words from the same song. The order comes from a seeded
// shuffle, so the server and the browser render the same quiz.

// First two comma parts and no ";" tail: "in a moment, soon, quickly" →
// "in a moment, soon". Keeps the buttons short on phones.
export const shortMeaning = (en = '') => en.split(';')[0].split(',').slice(0, 2).join(',').trim();

// "you (informal)" and "You" count as the same answer.
const sameAnswer = (text) => text.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

// Small deterministic generator (mulberry32) seeded from a string.
export const seededRandom = (seed = '') => {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) {
        h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    let a = h >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const shuffle = (list, random) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
};

// words: [{ ko, rom, en }] most useful first. Returns up to `size` questions,
// each { ko, rom, en, choices: [4 meanings], answer: index of the right one }.
// A word is skipped when the song has fewer than three other distinct meanings.
export function buildSongQuiz(words = [], { seed = '', size = 5 } = {}) {
    const pool = words
        .filter((w) => w?.ko && w?.en)
        .map((w) => ({ ...w, short: shortMeaning(w.en) }))
        .filter((w) => w.short);
    const random = seededRandom(seed);
    const questions = [];

    for (const word of pool) {
        if (questions.length >= size) break;
        const seen = new Set([sameAnswer(word.short)]);
        const others = [];
        for (const other of shuffle(pool, random)) {
            const key = sameAnswer(other.short);
            if (other.ko === word.ko || !key || seen.has(key)) continue;
            seen.add(key);
            others.push(other.short);
            if (others.length === 3) break;
        }
        if (others.length < 3) continue;
        const choices = shuffle([word.short, ...others], random);
        questions.push({ ko: word.ko, rom: word.rom || '', en: word.en, choices, answer: choices.indexOf(word.short) });
    }
    return questions;
}
