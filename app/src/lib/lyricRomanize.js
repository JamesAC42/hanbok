// Romanized lyrics: each Korean line as it's pronounced, in Revised
// Romanization (사랑해 → saranghae, 같이 → gachi), from es-hangul, which applies
// the sound-change rules. Runs on the server, so the romanized lines are in the
// HTML ("<song> lyrics romanized" is a common search).
import { romanize } from 'es-hangul';

const HANGUL = /[가-힣]/;

// One line, or null when it has no Hangul (English lines stay as they are).
export function romanizeLine(line, lang = 'ko') {
    if (lang !== 'ko' || !line || !HANGUL.test(line)) return null;
    try {
        return romanize(line.trim());
    } catch {
        return null;
    }
}

// The romanized version of every line of lyricsText, by line index
// (lyricsText.split('\n')); null for blank or non-Korean lines. Returns null
// when the song isn't Korean or has no Korean lines.
export function romanizeLyrics(text, lang = 'ko') {
    if (lang !== 'ko' || !text) return null;
    const lines = String(text).replace(/\r/g, '').split('\n').map((l) => romanizeLine(l, lang));
    return lines.some(Boolean) ? lines : null;
}
