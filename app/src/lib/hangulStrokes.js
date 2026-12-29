// Hangul drawn as strokes instead of font glyphs, so a letter can really move
// inside its block: ㅗ and ㅏ slide together, the silent ㅇ slips out, ㅆ drops
// in underneath. Every letter (jamo) is a set of cubic curves in a 0..1 box,
// and a syllable is a layout: which box each of its letters gets. Stroke
// weight is set after scaling, so squeezing a letter never thins it.

const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

// Vowels made of an under part and a right part, and finals made of two letters.
const VOWEL_PAIRS = { ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ' };
const FINAL_PAIRS = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };

export const UNDER_VOWELS = new Set('ㅗㅛㅜㅠㅡ');
export const RIGHT_VOWELS = new Set('ㅏㅑㅓㅕㅣㅐㅒㅔㅖ');
const WIDE_VOWELS = new Set('ㅐㅒㅔㅖ');

const HANGUL_START = 0xac00;

export const isSyllable = (ch) => {
    const code = ch ? ch.charCodeAt(0) : 0;
    return code >= HANGUL_START && code <= 0xd7a3;
};
export const isJamo = (ch) => /^[ㄱ-ㅎㅏ-ㅣ]$/.test(ch || '');

// 왔 → { cho: 'ㅇ', jung: 'ㅘ', jong: 'ㅆ' }
export const splitSyllable = (ch) => {
    if (!isSyllable(ch)) return null;
    const n = ch.charCodeAt(0) - HANGUL_START;
    return { cho: CHO[Math.floor(n / 588)], jung: JUNG[Math.floor(n / 28) % 21], jong: JONG[n % 28] };
};

export const joinSyllable = (cho, jung, jong = '') => {
    const c = CHO.indexOf(cho);
    const v = JUNG.indexOf(jung);
    const f = JONG.indexOf(jong);
    if (c < 0 || v < 0 || f < 0) return null;
    return String.fromCharCode(HANGUL_START + (c * 21 + v) * 28 + f);
};

/* ---------- Letters: strokes in a 0..1 box ---------- */

const line = (x0, y0, x1, y1) => [x0, y0, x0 + (x1 - x0) / 3, y0 + (y1 - y0) / 3, x0 + ((x1 - x0) * 2) / 3, y0 + ((y1 - y0) * 2) / 3, x1, y1];
const K = 0.5523;
const ring = (x, y, w, h) => {
    const cx = x + w / 2; const cy = y + h / 2; const rx = w / 2; const ry = h / 2;
    return [cx, y, cx + rx * K, y, x + w, cy - ry * K, x + w, cy, x + w, cy + ry * K, cx + rx * K, y + h, cx, y + h,
        cx - rx * K, y + h, x, cy + ry * K, x, cy, x, cy - ry * K, cx - rx * K, y, cx, y];
};
// The two legs of ㅅ, from a top point y.
const legs = (y) => {
    const h = 1 - y;
    return [
        [0.5, y, 0.5, y + h * 0.42, 0.3, y + h * 0.8, 0, 1],
        [0.5, y + h * 0.28, 0.54, y + h * 0.58, 0.72, y + h * 0.84, 1, 1],
    ];
};

// slant: beside a vertical vowel (가) the leg of ㄱ and ㅋ sweeps left; above a
// vowel or as a final (고, 막) it drops straight down.
const CONSONANTS = {
    ㄱ: (slant) => [line(0, 0, 1, 0), slant ? [1, 0, 0.98, 0.42, 0.72, 0.8, 0.12, 1] : line(1, 0, 1, 1)],
    ㄴ: () => [line(0, 0, 0, 1), line(0, 1, 1, 1)],
    ㄷ: () => [line(0, 0, 1, 0), line(0, 0, 0, 1), line(0, 1, 1, 1)],
    ㄹ: () => [line(0, 0, 1, 0), line(1, 0, 1, 0.5), line(1, 0.5, 0, 0.5), line(0, 0.5, 0, 1), line(0, 1, 1, 1)],
    ㅁ: () => [line(0, 0, 1, 0), line(1, 0, 1, 1), line(1, 1, 0, 1), line(0, 1, 0, 0)],
    ㅂ: () => [line(0, 0, 0, 1), line(1, 0, 1, 1), line(0, 0.45, 1, 0.45), line(0, 1, 1, 1)],
    ㅅ: () => legs(0),
    ㅇ: () => [ring(0, 0, 1, 1)],
    ㅈ: () => [line(0.04, 0, 0.96, 0), ...legs(0)],
    ㅊ: () => [line(0.5, 0, 0.5, 0.24), line(0.04, 0.24, 0.96, 0.24), ...legs(0.24)],
    ㅋ: (slant) => [line(0, 0, 1, 0), slant ? [1, 0, 0.98, 0.42, 0.72, 0.8, 0.12, 1] : line(1, 0, 1, 1), slant ? line(0, 0.46, 0.93, 0.42) : line(0, 0.48, 1, 0.48)],
    ㅌ: () => [line(0, 0, 1, 0), line(0, 0, 0, 1), line(0, 1, 1, 1), line(0, 0.5, 0.94, 0.5)],
    ㅍ: () => [line(0, 0, 1, 0), line(0, 1, 1, 1), line(0.28, 0, 0.28, 1), line(0.72, 0, 0.72, 1)],
    ㅎ: () => [line(0.5, 0, 0.5, 0.2), line(0, 0.2, 1, 0.2), ring(0.14, 0.46, 0.72, 0.54)],
};
const DOUBLES = { ㄲ: 'ㄱ', ㄸ: 'ㄷ', ㅃ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ' };

// Right-hand vowels all start with the pillar, then its ticks, so one can grow
// into another (ㅣ into ㅕ) by letting ticks out of the pillar.
const VOWELS = {
    ㅏ: [line(0.28, 0, 0.28, 1), line(0.28, 0.46, 1, 0.46)],
    ㅑ: [line(0.28, 0, 0.28, 1), line(0.28, 0.33, 1, 0.33), line(0.28, 0.6, 1, 0.6)],
    ㅓ: [line(0.82, 0, 0.82, 1), line(0.82, 0.46, 0, 0.46)],
    ㅕ: [line(0.82, 0, 0.82, 1), line(0.82, 0.33, 0, 0.33), line(0.82, 0.6, 0, 0.6)],
    ㅣ: [line(0.6, 0, 0.6, 1)],
    ㅐ: [line(1, 0, 1, 1), line(1, 0.48, 0.3, 0.48), line(0.3, 0.04, 0.3, 0.96)],
    ㅒ: [line(1, 0, 1, 1), line(1, 0.35, 0.3, 0.35), line(1, 0.61, 0.3, 0.61), line(0.3, 0.04, 0.3, 0.96)],
    ㅔ: [line(1, 0, 1, 1), line(0.42, 0.48, 0, 0.48), line(0.42, 0.04, 0.42, 0.96)],
    ㅖ: [line(1, 0, 1, 1), line(0.42, 0.35, 0, 0.35), line(0.42, 0.61, 0, 0.61), line(0.42, 0.04, 0.42, 0.96)],
    ㅗ: [line(0, 1, 1, 1), line(0.5, 1, 0.5, 0)],
    ㅛ: [line(0, 1, 1, 1), line(0.33, 1, 0.33, 0), line(0.67, 1, 0.67, 0)],
    ㅜ: [line(0, 0, 1, 0), line(0.5, 0, 0.5, 1)],
    ㅠ: [line(0, 0, 1, 0), line(0.33, 0, 0.33, 1), line(0.67, 0, 0.67, 1)],
    ㅡ: [line(0, 0.5, 1, 0.5)],
};

// tick: in ㅝ and ㅞ the short stroke sits below the bar of ㅜ, not across it.
const unitStrokes = (jamo, slant = false, tick = null) => {
    if (VOWELS[jamo]) {
        if (tick === null) return VOWELS[jamo];
        const [pillar, short, ...rest] = VOWELS[jamo];
        return [pillar, short.map((v, i) => (i % 2 ? tick : v)), ...rest];
    }
    const single = DOUBLES[jamo];
    if (single) {
        const half = CONSONANTS[single](slant && single !== 'ㄱ');
        const wide = 'ㅅㅈ'.includes(single) ? 0.44 : 0.38;
        const shift = (dx) => half.map((s) => s.map((v, i) => (i % 2 ? v : v * wide + dx)));
        return [...shift(0), ...shift(1 - wide)];
    }
    return CONSONANTS[jamo] ? CONSONANTS[jamo](slant) : [];
};

/* ---------- Syllable layouts: boxes in a 100 x 100 block ---------- */

const box = (x0, y0, x1, y1) => ({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });

// Letters that need their full height or width look small or large in the same
// box, so a few get nudged.
const fit = (jamo, b) => {
    if (jamo === 'ㅇ') { // keep the ring round: never much wider than tall
        const w = Math.min(b.w, b.h * 1.18);
        const h = Math.min(b.h, b.w * 1.12);
        return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h };
    }
    if (jamo === 'ㅎ' || jamo === 'ㅊ') return { x: b.x, y: b.y - 4, w: b.w, h: b.h + 6 };
    return b;
};

const layout = (under, right, jong) => {
    const wide = right && WIDE_VOWELS.has(right);
    const leftTick = right && 'ㅓㅕ'.includes(right);
    if (under && right) {
        const px = wide ? [66, 91] : leftTick ? [62, 88] : [72, 93];
        return jong
            ? { cho: box(17, 11, 51, 28), under: box(10, under === 'ㅜ' ? 41 : 40, 60, under === 'ㅜ' ? 55 : 52), right: box(px[0], 9, px[1], 58), tick: 0.89, jong: box(30, 68, 82, 89) }
            : { cho: box(16, 15, 51, 40), under: box(10, 57, 60, under === 'ㅜ' ? 84 : 75), right: box(px[0], 10, px[1], 90), tick: 0.66 };
    }
    if (under) {
        const low = 'ㅜㅠ'.includes(under);
        return jong
            ? { cho: box(29, 10, 71, 29), under: under === 'ㅡ' ? box(11, 43, 89, 55) : low ? box(11, 44, 89, 57) : box(11, 39, 89, 53), jong: box(29, 68, 71, 90) }
            : { cho: box(27, 13, 73, 42), under: under === 'ㅡ' ? box(10, 66, 90, 82) : low ? box(10, 60, 90, 89) : box(10, 56, 90, 80) };
    }
    const px = wide ? [59, 89] : leftTick ? [62, 88] : [70, 93];
    const cx = wide ? 45 : leftTick ? 44 : 53;
    return jong
        ? { cho: box(13, 14, cx, 45), right: box(px[0], 8, px[1], 55), jong: box(27, 68, 82, 91) }
        : { cho: box(13, 24, cx, 74), right: box(px[0], 9, px[1], 91) };
};

const weightFor = (parts) => {
    const n = parts.reduce((sum, p) => sum + (DOUBLES[p.jamo] ? 1.7 : 1), 0);
    return n >= 5 ? 7.8 : n >= 4 ? 8.8 : n >= 3 ? 9.8 : 10.8;
};

const DENSE = new Set('ㄹㅂㅃㅌㅎㅊㅉㄸㄲㅆ');

// The letters of one block with their places:
// [{ slot: 'cho'|'under'|'right'|'jong'|'lone', jamo, box, weight, slant }]
export const syllableParts = (ch) => {
    if (isJamo(ch)) {
        const pair = FINAL_PAIRS[ch] || VOWEL_PAIRS[ch];
        if (pair) return [...pair].map((jamo, i) => ({ slot: 'lone', jamo, box: box(14 + i * 40, 28, 46 + i * 40, 72), weight: 9.6, slant: false }));
        const b = RIGHT_VOWELS.has(ch) ? box(36, 14, 64, 86) : UNDER_VOWELS.has(ch) ? box(14, 38, 86, 64) : box(26, 27, 74, 73);
        return [{ slot: 'lone', jamo: ch, box: fit(ch, b), weight: 10.5, slant: false }];
    }
    const s = splitSyllable(ch);
    if (!s) return null;
    const [a, b] = VOWEL_PAIRS[s.jung] || s.jung;
    const under = UNDER_VOWELS.has(a) ? a : null;
    const right = b || (under ? null : a);
    const finals = s.jong ? [...(FINAL_PAIRS[s.jong] || s.jong)] : [];
    const at = layout(under, right, finals.length > 0);
    const parts = [{ slot: 'cho', jamo: s.cho, box: fit(s.cho, at.cho), slant: !under }];
    if (under) parts.push({ slot: 'under', jamo: under, box: at.under, slant: false });
    if (right) parts.push({ slot: 'right', jamo: right, box: at.right, slant: false, ...(under === 'ㅜ' && 'ㅓㅔ'.includes(right) ? { tick: at.tick } : {}) });
    if (finals.length === 2) {
        const b2 = { ...at.jong, x: at.jong.x - 7, w: at.jong.w + 10 };
        const w = b2.w * 0.43;
        parts.push({ slot: 'jong', jamo: finals[0], box: { ...b2, w }, slant: false });
        parts.push({ slot: 'jong', jamo: finals[1], box: fit(finals[1], { ...b2, x: b2.x + b2.w - w, w }), slant: false });
    } else if (finals.length) {
        parts.push({ slot: 'jong', jamo: finals[0], box: fit(finals[0], at.jong), slant: false });
    }
    const weight = weightFor(parts);
    return parts.map((p) => ({ ...p, weight: weight - (DENSE.has(p.jamo) && p.box.h < 40 ? 0.9 : 0) }));
};

/* ---------- Turning parts into SVG paths ---------- */

const place = (stroke, b) => stroke.map((v, i) => (i % 2 ? b.y + v * b.h : b.x + v * b.w));

export const partStrokes = (part, b = part.box) => unitStrokes(part.jamo, part.slant, part.tick ?? null).map((s) => place(s, b));

export const strokePath = (points) => {
    const n = points.map((v) => Math.round(v * 100) / 100);
    let d = `M${n[0]} ${n[1]}`;
    for (let i = 2; i < n.length; i += 6) d += `C${n.slice(i, i + 6).join(' ')}`;
    return d;
};
