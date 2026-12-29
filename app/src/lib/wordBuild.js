// Turns a word's conjugation steps into something that can be scrubbed: a list
// of frames (the word after each step) and, between two frames, a plan of where
// every letter goes. Pure functions, so the picture is a function of one number
// (how far along you are) and the same data can drive a slider or a video.
import { syllableParts, splitSyllable, joinSyllable, isSyllable, isJamo, RIGHT_VOWELS, UNDER_VOWELS } from './hangulStrokes.js';
import { formsFromText } from './conjugationText.js';

/* ---------- Splitting a word into tiles ---------- */

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
export const toChars = (text) => {
    const s = (text || '').normalize('NFC');
    return segmenter ? [...segmenter.segment(s)].map((g) => g.segment) : [...s];
};

// One tile per character, with the letters inside it. Anything that isn't
// Hangul is a single part: the character itself.
export const tilesOf = (text) => toChars(text).map((ch) => {
    if (!ch.trim()) return { ch, gap: true, parts: [] };
    const parts = isSyllable(ch) || isJamo(ch) ? syllableParts(ch) : null;
    return { ch, gap: false, parts: parts || [{ slot: 'glyph', jamo: ch }] };
});

const flat = (tiles) => tiles.flatMap((tile, t) => tile.parts.map((part, p) => ({ ...part, t, p })));

/* ---------- Matching the letters of two forms ---------- */

// Japanese verbs change along a row (く → き → か), so those pairs roll.
const KANA_ROWS = ['かきくけこ', 'がぎぐげご', 'さしすせそ', 'たちつてと', 'なにぬねの', 'ばびぶべぼ', 'まみむめも', 'らりるれろ', 'わいうえお'];
export const kanaRow = (a, b) => KANA_ROWS.find((row) => a !== b && row.includes(a) && row.includes(b)) || null;
// Sound changes before て and た: 書く → 書い(て), 飲む → 飲ん(だ), 買う → 買っ(た).
const SOUND_CHANGES = new Set(['くい', 'ぐい', 'むん', 'ぶん', 'ぬん', 'うっ', 'つっ', 'るっ']);
const kanaTurns = (a, b) => !!kanaRow(a, b) || SOUND_CHANGES.has(a + b);

const isSilent = (part) => part.slot === 'cho' && part.jamo === 'ㅇ';
const isVowel = (part) => RIGHT_VOWELS.has(part.jamo) || UNDER_VOWELS.has(part.jamo);

const swapCost = (a, b) => {
    if (a.jamo === b.jamo) return a.slot === b.slot ? 0 : 0.25;
    if (a.slot === 'glyph' && b.slot === 'glyph') {
        if (kanaRow(a.jamo, b.jamo)) return 0.45;
        if (SOUND_CHANGES.has(a.jamo + b.jamo)) return 0.6;
        return a.jamo.toLowerCase() === b.jamo.toLowerCase() ? 0.1 : Infinity;
    }
    if (a.slot === 'glyph' || b.slot === 'glyph') return Infinity;
    if (RIGHT_VOWELS.has(a.jamo) && RIGHT_VOWELS.has(b.jamo)) return 0.45;
    if (UNDER_VOWELS.has(a.jamo) && UNDER_VOWELS.has(b.jamo)) return 0.6;
    if (a.slot === 'jong' && b.slot === 'jong') return 0.6;
    return Infinity;
};
const dropCost = (a) => (isSilent(a) ? 0.15 : isVowel(a) ? 0.5 : 1);
const addCost = (b) => (isSilent(b) ? 0.7 : 1);

// Cheapest way to turn the letters of one form into the next, in order. Tiles
// that start both forms the same way (공부 in 공부하 → 공부했) stay put.
const align = (from, to, kept = 0) => {
    if (kept) {
        const rest = align(from.slice(kept), to.slice(kept));
        return { cost: rest.cost, pairs: [...Array(kept).keys(), ...rest.pairs.map((k) => (k < 0 ? k : k + kept))] };
    }
    const n = from.length; const m = to.length;
    const cost = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity));
    const back = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
    cost[0][0] = 0;
    for (let i = 0; i <= n; i += 1) {
        for (let j = 0; j <= m; j += 1) {
            const here = cost[i][j];
            if (here === Infinity) continue;
            const step = (i2, j2, c, op) => {
                if (here + c < cost[i2][j2] - 1e-9) { cost[i2][j2] = here + c; back[i2][j2] = op; }
            };
            if (i < n && j < m) step(i + 1, j + 1, swapCost(from[i], to[j]), 'swap');
            if (i < n) step(i + 1, j, dropCost(from[i]), 'drop');
            if (j < m) step(i, j + 1, addCost(to[j]), 'add');
        }
    }
    const pairs = new Array(m).fill(-1); // for each letter of `to`, the one it came from
    let i = n; let j = m;
    while (i > 0 || j > 0) {
        const op = back[i][j];
        if (op === 'swap') { i -= 1; j -= 1; pairs[j] = i; } else if (op === 'drop') i -= 1; else j -= 1;
    }
    return { cost: cost[n][m], pairs };
};

/* ---------- The plan for one step ---------- */

// The part of the word this step brought, as tiles of its own. The analysis
// names it (았); if not, or if it doesn't fit, it is read off the letters that
// have no source: ㅏㅆ in 왔 becomes the tile 았.
const leftoverPiece = (toTiles, pairs, to) => {
    const fresh = to.map((part, i) => (pairs[i] === -1 ? part : null)).filter(Boolean);
    const out = [];
    toTiles.forEach((tile, t) => {
        const mine = fresh.filter((p) => p.t === t);
        if (!mine.length) return;
        if (mine.length === tile.parts.length) { out.push(tile.ch); return; }
        const vowels = mine.filter(isVowel).map((p) => p.jamo);
        const finals = mine.filter((p) => p.slot === 'jong').map((p) => p.jamo);
        const real = splitSyllable(tile.ch);
        if (vowels.length && real) {
            const jung = vowels.length === 2 ? real.jung : vowels[0];
            const made = joinSyllable(mine.some((p) => p.slot === 'cho') ? real.cho : 'ㅇ', jung, finals.length ? real.jong : '');
            if (made) { out.push(made); return; }
        }
        mine.forEach((p) => out.push(p.jamo));
    });
    return out.join('');
};

const planStep = (fromText, toText, piece) => {
    const a = tilesOf(fromText);
    const b = tilesOf(toText);
    const fromParts = flat(a);
    const toParts = flat(b);

    let same = 0;
    while (same < a.length && same < b.length && a[same].ch === b[same].ch) same += 1;
    const kept = a.slice(0, same).reduce((n, tile) => n + tile.parts.length, 0);

    const plain = align(fromParts, toParts, kept);
    let used = '';
    let best = plain;
    if (piece) {
        const p = flat(tilesOf(piece));
        const withPiece = align([...fromParts, ...p], toParts, kept);
        // 되 + 어 → 돼, 사 + 아 → 사: a lone vowel can vanish into the one before it.
        const loneVowel = p.length === 2 && isSilent(p[0]) && isVowel(p[1]);
        const vowelGrew = plain.pairs.some((s, i) => s >= 0 && isVowel(toParts[i]) && fromParts[s].jamo !== toParts[i].jamo);
        const melts = loneVowel && toText.length === fromText.length && (vowelGrew || fromText === toText);
        // Otherwise the piece has to supply letters, not just ride along. A
        // rolling kana (す → せ) beats dropping it for a piece that repeats it.
        const helps = withPiece.pairs.some((s) => s >= fromParts.length);
        const rolls = plain.pairs.some((s, i) => s >= 0 && kanaTurns(fromParts[s].jamo, toParts[i].jamo));
        if (melts || (helps && withPiece.cost < plain.cost - (rolls ? 1 : 0.2))) { best = withPiece; used = piece; }
    }
    if (!used) {
        const left = leftoverPiece(b, plain.pairs, toParts);
        if (left) {
            const again = align([...fromParts, ...flat(tilesOf(left))], toParts, kept);
            if (again.cost < plain.cost) { best = again; used = left; }
        }
    }

    const p = tilesOf(used);
    const source = [...a.map((tile) => ({ ...tile, piece: false })), ...p.map((tile) => ({ ...tile, piece: true }))];
    const parts = flat(source);
    const pairs = [...best.pairs];
    const taken = new Set(pairs.filter((s) => s >= 0));

    // ㅂ that turns into 우 (춥 → 추워): not the same place, but the same letter's doing.
    toParts.forEach((part, i) => {
        if (pairs[i] !== -1 || !UNDER_VOWELS.has(part.jamo)) return;
        const bieup = parts.findIndex((q, k) => !taken.has(k) && q.slot === 'jong' && q.jamo === 'ㅂ' && Math.abs(q.t - part.t) <= 1);
        if (bieup >= 0) { pairs[i] = bieup; taken.add(bieup); }
    });

    // Letters with no source of their own: a twin of the same letter next door
    // splits off from it (모르 → 몰라), anything else just grows in.
    const moves = toParts.map((part, i) => {
        if (pairs[i] >= 0) return { from: pairs[i], to: i, twin: false };
        const twin = pairs.findIndex((s, k) => s >= 0 && toParts[k].jamo === part.jamo && Math.abs(toParts[k].t - part.t) <= 1 && part.slot !== 'glyph');
        return { from: twin >= 0 ? pairs[twin] : -1, to: i, twin: twin >= 0 };
    });

    // Where each source tile ends up: with most of its letters. A tile whose
    // letters are all gone has fallen out of the word, unless a neighbour took
    // it in (the silent ㅇ of 어 in 마셔).
    const home = source.map((tile, t) => {
        const votes = new Map();
        moves.forEach((m) => {
            if (m.twin || m.from < 0 || parts[m.from].t !== t) return;
            const target = toParts[m.to].t;
            votes.set(target, (votes.get(target) || 0) + 1);
        });
        if (!votes.size) return -1;
        return [...votes].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0][0];
    });

    // A letter that has no place in the next form either melts into the letter
    // that replaced it or, if its whole tile went, falls with the tile.
    const gone = parts.map((part, k) => {
        if (taken.has(k)) return null;
        const near = home[part.t] >= 0 ? home[part.t]
            : (source[part.t].piece || isSilent(part) || isVowel(part)) && part.slot !== 'glyph' && part.t > 0 && source[part.t].piece ? home[part.t - 1] : -1;
        if (near < 0) return { part: k, into: -1 };
        const targets = toParts.map((q, i) => ({ q, i })).filter(({ q }) => q.t === near);
        const pick = (isVowel(part) && (targets.find(({ q }) => q.slot === part.slot) || targets.find(({ q }) => isVowel(q)))) || null;
        return { part: k, into: pick ? pick.i : -1, tile: near };
    }).filter(Boolean);
    source.forEach((tile, t) => { // a swallowed piece rides into the tile before it
        if (home[t] < 0 && tile.piece && t > 0 && !tile.gap && gone.some((g) => parts[g.part].t === t && g.tile >= 0)) home[t] = home[t - 1];
    });

    return { source, sourceParts: parts, target: b, targetParts: toParts, moves, gone, home, piece: used };
};

/* ---------- Frames ---------- */

const clean = (text) => (typeof text === 'string' ? text.normalize('NFC').replace(/[-‐‑–—~〜()[\]{}"'“”‘’.,!?。、！？…]/g, '').replace(/\s+/g, ' ').trim() : '');
// A caption is a few words. The rare long one keeps only its first sense.
const cleanMeaning = (text) => {
    const s = typeof text === 'string' ? text.trim() : '';
    return s.length > 40 ? s.split(/[;,/(]/)[0].trim() || s : s;
};
const cleanTitle = (text) => (typeof text === 'string' ? text.replaceAll('_', ' ').trim() : '');

const MAX_TILES = 14;

// Colours: the dictionary form is one colour and every step that adds
// something brings the next one, so the finished word shows who brought what.
export const TONES = 5;

// What the path under the word says for a step that adds no ending of its own:
// −다 for 오다 → 오, く→か for 行く → 行か.
const changeLabel = (from, to) => {
    const a = toChars(from); const b = toChars(to);
    let head = 0;
    while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
    let tail = 0;
    while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail += 1;
    const old = a.slice(head, a.length - tail).join('');
    const now = b.slice(head, b.length - tail).join('');
    if (!old) return `+${now}`;
    return now ? `${old}→${now}` : `−${old}`;
};

const kindOf = (from, to, plan) => {
    if (plan.piece) return 'add';
    const f = toChars(from); const t = toChars(to);
    return t.length < f.length ? 'drop' : 'change';
};

const paint = (frames, steps) => {
    let owners = frames[0].tiles.map((tile) => tile.parts.map(() => 0));
    frames[0].owners = owners;
    let tone = 0;
    steps.forEach((step, i) => {
        if (step.kind !== 'drop') tone = tone >= TONES - 1 ? 1 : tone + 1;
        step.tone = step.kind === 'drop' ? 'drop' : tone;
        const next = step.plan.target.map((tile) => tile.parts.map(() => tone));
        step.plan.moves.forEach((m) => {
            if (m.from < 0) return;
            const src = step.plan.sourceParts[m.from];
            const dst = step.plan.targetParts[m.to];
            if (step.plan.source[src.t].piece || src.jamo !== dst.jamo) return;
            next[dst.t][dst.p] = owners[src.t][src.p];
        });
        owners = next;
        frames[i + 1].owners = owners;
    });
};

// The breakdown may say the learner got this word wrong (듣었어요 → 들었어요).
// Returns null when it didn't, otherwise a test for the right form. soft: the
// word is fine and the fix only adds respect (mistakeMarks mistakesForBuild).
const correction = (text, mistakes) => {
    const tight = (s) => clean(s).replaceAll(' ', '');
    const word = tight(text);
    for (const m of Array.isArray(mistakes) ? mistakes : []) {
        const wrong = tight(m?.wrong); const fix = tight(m?.fix);
        if (!word || !wrong || !fix || wrong === fix) continue;
        if (word.includes(wrong)) { // the word, or just the part that's off (듣었 → 들었)
            const right = word.replace(wrong, fix);
            return { soft: !!m.soft, isRight: (form) => tight(form) === right };
        }
        if (wrong.includes(word) && !fix.includes(word)) return { soft: !!m.soft, isRight: (form) => fix.includes(tight(form)) }; // a longer phrase
    }
    return null;
};

// wordInfo is one word of an analysis, mistakes the list from its sentence.
// Returns null when there is nothing to build (no steps, the word never
// changes, or it is misspelled and the steps don't lead to the right form),
// otherwise { frames: [{ form, meaning, notes: [{ title, text }], tiles, owners }],
//   steps: [{ plan, kind, tone, label }], width, instead }. instead is the
// learner's spelling when the build ends on a corrected one, soft whether that
// spelling was fine (갔어, built into the respectful 가셨어).
export const buildWord = (wordInfo, language, mistakes) => {
    const raw = wordInfo?.grammar?.conjugation?.steps;
    if (!Array.isArray(raw) || !raw.length) return null;
    const steps = raw
        .map((s) => (typeof s === 'string' ? { title: cleanTitle(s), text: '' } : { title: cleanTitle(s?.step), text: s?.explanation || '', form: clean(s?.form), piece: clean(s?.piece).replaceAll(' ', ''), meaning: cleanMeaning(s?.meaning) }))
        .filter((s) => s.title || s.text);
    const first = clean(wordInfo.dictionary_form) || clean(wordInfo.text);
    const written = clean(wordInfo.text) || first;
    if (!steps.length || !first) return null;
    let last = written;
    const fixed = correction(written, mistakes);
    if (fixed) {
        const told = steps.filter((s) => s.form).at(-1)?.form;
        const asWritten = fixed.soft && (!told || told === written); // 갔어 is fine as it is
        if (!asWritten && (!told || !fixed.isRight(told))) return null; // never teach the mistake
        if (!asWritten) last = told;
    }

    // Analyses from before Dec 2026 have no form per step: read it out of the text.
    const told = steps.some((s) => s.form);
    const forms = told ? steps.map((s) => s.form) : formsFromText(steps, first, last, language);

    const frames = [{ form: first, meaning: cleanMeaning(wordInfo.grammar.conjugation.base_meaning), notes: [], piece: '' }];
    // Every Korean verb loses -다 first. When the steps skip that, add it.
    const next = forms.find((form) => form && form !== first) || last;
    if (language === 'ko' && first.length > 1 && first.endsWith('다') && next !== first && !next.startsWith(first) && next !== first.slice(0, -1)) {
        frames.push({ form: first.slice(0, -1), meaning: '', notes: [], piece: '', stem: true });
    }
    let waiting = [];
    steps.forEach((step, i) => {
        const note = { title: step.title, text: step.text };
        const prev = frames[frames.length - 1];
        const form = forms[i];
        if (!form) { waiting.push(note); return; }
        const adds = step.piece && form === prev.form && told && !prev.form.endsWith(step.piece);
        if (form === prev.form && !adds) { // "Base form: 오다", "Result: 왔어"
            if (told || frames.length === 1) prev.notes.push(...waiting, note);
            waiting = [];
            return;
        }
        frames.push({ form, meaning: step.meaning || '', notes: [...waiting, note], piece: step.piece || '' });
        waiting = [];
    });

    // The word must end up as it stands in the sentence. What is still missing
    // is usually a particle, which the analysis lists on its own.
    const end = frames[frames.length - 1];
    if (end.form !== last && end.form.toLowerCase() !== last.toLowerCase()) {
        const rest = last.startsWith(end.form) ? last.slice(end.form.length) : '';
        const particle = rest && (wordInfo.grammar.particles || []).find((p) => clean(p?.particle) === rest);
        const notes = particle && !waiting.length ? [{ title: '', text: particle.function || '' }] : waiting;
        if (!rest && !told && frames.length > 1 && !notes.length) end.form = last;
        else frames.push({ form: last, meaning: '', notes, piece: rest });
        waiting = [];
    } else if (waiting.length) end.notes.push(...waiting);

    if (frames.length < 2 || frames.some((f) => toChars(f.form).length > MAX_TILES)) return null;

    frames.forEach((f) => { f.tiles = tilesOf(f.form); });
    const built = frames.slice(1).map((frame, i) => {
        const plan = planStep(frames[i].form, frame.form, frame.piece);
        const kind = kindOf(frames[i].form, frame.form, plan);
        const label = kind === 'add' ? `+${plan.piece}` : changeLabel(frames[i].form, frame.form);
        return { plan, kind, label };
    });
    paint(frames, built);
    const width = Math.max(...frames.map((f) => f.tiles.length), ...built.map((s) => s.plan.source.length));
    return { frames, steps: built, width, instead: last !== written ? written : '', soft: !!fixed?.soft };
};
