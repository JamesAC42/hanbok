// Which writing system most of the letters in a text use. Breakdown refusals
// ("not Korean") log it, so we can tell English and romanized input apart from
// the wrong language picked in the switcher.
const SCRIPTS = [
    ['hangul', /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF]/],
    ['kana', /[\u3040-\u30FF\u31F0-\u31FF\uFF66-\uFF9F]/],
    ['han', /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/],
    ['cyrillic', /[\u0400-\u04FF]/],
    ['devanagari', /[\u0900-\u097F]/],
    ['latin', /[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/],
];

export function inputScript(text = '') {
    const counts = {};
    let letters = 0;
    for (const ch of String(text)) {
        const hit = SCRIPTS.find(([, re]) => re.test(ch));
        if (!hit) continue;
        counts[hit[0]] = (counts[hit[0]] || 0) + 1;
        letters += 1;
    }
    if (!letters) return 'none';
    // Japanese mixes kana and kanji.
    if (counts.kana && counts.han) {
        counts.kana += counts.han;
        delete counts.han;
    }
    const [top, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return n / letters >= 0.8 ? top : 'mixed';
}

export function lengthBucket(text = '') {
    const n = [...String(text).trim()].length;
    if (n <= 10) return 'short';
    if (n <= 40) return 'medium';
    return 'long';
}

// Languages written in their own script, where Latin-letter input is English
// (or the language spelled out by sound) and "How do I say" can turn it into
// the real thing.
const OWN_SCRIPT = new Set(['ko', 'ja', 'zh', 'zh-TW', 'ru', 'hi']);

export function canSayItInstead(language, text, errorType) {
    return OWN_SCRIPT.has(language)
        && /^not_/.test(errorType || '')
        && inputScript(text) === 'latin';
}
