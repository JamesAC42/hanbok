// Snippet copy for programmatic pages. Google cuts titles around 60 characters
// (the root layout adds " | Hanbok") and descriptions around 155–160.

const DESCRIPTION_LIMIT = 155;
const GRAMMAR_TAIL = 'Formation, examples, and look-alikes.';

export function japaneseGrammarName(pattern) {
    return pattern.form.includes('(') ? pattern.form : `${pattern.form} (${pattern.roman})`;
}

// Shorten on a word boundary. A hard cut is only for a single token longer than max.
function cutAtWord(text, max) {
    if (text.length <= max) return text;
    let slice = text.slice(0, max);
    const space = slice.lastIndexOf(' ');
    if (space >= Math.ceil(max * 0.6)) slice = slice.slice(0, space);
    slice = slice.replace(/[\s,;:–—-]+$/u, '');
    return slice || text.slice(0, max).trimEnd();
}

// Keep the closing promise. Shorten the gloss on a word boundary, never mid-word.
function boundedDescription(head, meaning, tail) {
    const full = `${head}${meaning}. ${tail}`;
    if (full.length <= DESCRIPTION_LIMIT) return full;

    const ending = `… ${tail}`;
    const room = DESCRIPTION_LIMIT - head.length - ending.length;
    if (room >= 8) {
        let gloss = meaning.length > room ? cutAtWord(meaning, room) : meaning;
        let result = `${head}${gloss}${ending}`;
        if (result.length > DESCRIPTION_LIMIT) {
            gloss = cutAtWord(gloss, Math.max(1, room - (result.length - DESCRIPTION_LIMIT)));
            result = `${head}${gloss}${ending}`;
        }
        if (gloss && result.length <= DESCRIPTION_LIMIT) return result;
    }

    const clipped = cutAtWord(full, DESCRIPTION_LIMIT - 1);
    const fallback = `${clipped || full.slice(0, DESCRIPTION_LIMIT - 1)}…`;
    return fallback.length <= DESCRIPTION_LIMIT ? fallback : fallback.slice(0, DESCRIPTION_LIMIT);
}

export function japaneseGrammarDescription(pattern) {
    const named = japaneseGrammarName(pattern);
    const head = `What ${named} means in Japanese (${pattern.level}): `;
    const meaning = String(pattern.meaning ?? '').trim();
    return boundedDescription(head, meaning, GRAMMAR_TAIL);
}

export function koreanGrammarDescription(pattern) {
    const head = `What ${pattern.form} (${pattern.roman}) means in Korean (${pattern.level}): `;
    const meaning = String(pattern.meaning ?? '').trim();
    return boundedDescription(head, meaning, GRAMMAR_TAIL);
}

// The ending is the query, so it stays at the front of the title.
export function koreanGrammarTitle(pattern) {
    return `${pattern.form}: ${pattern.meaning} (Korean Grammar)`;
}
