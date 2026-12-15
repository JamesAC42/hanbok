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

// The blank in a gap question's line.
export const GAP = '＿＿＿';

// The song's line with the word blanked out, or null when the word's form in
// the song isn't in the line as written. Every place the word is sung as a whole word becomes a gap, so a repeated
// word ("더 깊게 더 깊게") doesn't give the answer away. Falls back to the first
// match inside a word when the song never sings it on its own.
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const gapLine = (word) => {
    if (!word?.line || !word?.seen || !word.line.includes(word.seen)) return null;
    const whole = new RegExp(`(^|[\\s"'“‘(])${escapeRe(word.seen)}(?=$|[\\s,.!?"'”’)~…])`, 'gu');
    if (word.line.match(whole)) return word.line.replace(whole, (m, before) => before + GAP);
    return word.line.replace(word.seen, GAP);
};

// words: [{ ko, rom, en, seen?, line?, lineEn? }] most useful first. Returns up to
// `size` questions. Two kinds, alternating where the song allows:
//   meaning: { type: 'meaning', ko, rom, en, choices: [4 meanings], answer }
//   gap:     { type: 'gap', ko, rom, en, line (with GAP), lineEn, choices: [4 forms as sung], answer }
// The gap questions use the form sung in the line (떠나고, not 떠나다) and other
// words' sung forms as the wrong choices. A word is skipped when the song has
// fewer than three other distinct answers for it.
export function buildSongQuiz(words = [], { seed = '', size = 5, gaps = true } = {}) {
    const pool = words
        .filter((w) => w?.ko && w?.en)
        .map((w) => ({ ...w, short: shortMeaning(w.en) }))
        .filter((w) => w.short);
    const random = seededRandom(seed);
    const questions = [];

    const meaning = (word) => {
        const seen = new Set([sameAnswer(word.short)]);
        const others = [];
        for (const other of shuffle(pool, random)) {
            const key = sameAnswer(other.short);
            if (other.ko === word.ko || !key || seen.has(key)) continue;
            seen.add(key);
            others.push(other.short);
            if (others.length === 3) break;
        }
        if (others.length < 3) return null;
        const choices = shuffle([word.short, ...others], random);
        return { type: 'meaning', ko: word.ko, rom: word.rom || '', en: word.en, choices, answer: choices.indexOf(word.short) };
    };

    const gap = (word) => {
        const line = gapLine(word);
        if (!line) return null;
        const others = [];
        const used = new Set([word.seen]);
        for (const other of shuffle(pool, random)) {
            const form = other.seen || other.ko;
            // a wrong choice can't also be sung in this line, or it could be right too
            if (other.ko === word.ko || used.has(form) || word.line.includes(form)) continue;
            used.add(form);
            others.push(form);
            if (others.length === 3) break;
        }
        if (others.length < 3) return null;
        const choices = shuffle([word.seen, ...others], random);
        return { type: 'gap', ko: word.ko, rom: word.rom || '', en: word.en, line, lineEn: word.lineEn || '', choices, answer: choices.indexOf(word.seen) };
    };

    for (const word of pool) {
        if (questions.length >= size) break;
        // every other question fills a gap in the lyrics, when it can
        const wantGap = gaps && questions.length % 2 === 1;
        const q = (wantGap && gap(word)) || meaning(word);
        if (q) questions.push(q);
    }
    return questions;
}
