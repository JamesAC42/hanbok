// Draws a word build (lib/wordBuild.js) at any point t: 0 is the dictionary
// form, 1 the word after its first step, 1.5 halfway into the second. Returns
// plain numbers and path data, so React, a test or a video can use the same
// picture. Units: a tile is 100 wide.
import { partStrokes, strokePath, RIGHT_VOWELS } from './hangulStrokes.js';
import { kanaRow } from './wordBuild.js';

export const TILE = 100;
const GAP = 12;
const SPACE = 34;
export const HEIGHT = 208;
const TOP = 54; // y of the tiles
const PAD = 9; // a letter block sits this far inside its tile
const INNER = (TILE - PAD * 2) / 100;

const clamp = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, p) => a + (b - a) * p;
const inOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - ((-2 * p + 2) ** 3) / 2);
const out = (p) => 1 - (1 - p) ** 2;
const within = (p, from, to) => clamp((p - from) / (to - from));

const widthOf = (tile) => (tile.gap ? SPACE : TILE);
// Left edge of every tile in a row centered on 0.
const row = (tiles) => {
    const total = tiles.reduce((sum, tile) => sum + widthOf(tile), 0) + GAP * Math.max(0, tiles.length - 1);
    let x = -total / 2;
    return tiles.map((tile) => { const at = x; x += widthOf(tile) + GAP; return at; });
};

export const sceneWidth = (build) => Math.max(3.3, build.width) * (TILE + GAP) + 36;

const inTile = (b, x, y) => ({ x: x + PAD + b.x * INNER, y: y + PAD + b.y * INNER, w: b.w * INNER, h: b.h * INNER });
const strokesAt = (part, x, y) => partStrokes(part, inTile(part.box, x, y));

const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const around = (strokes, cx, cy, scale) => strokes.map((s) => s.map((v, i) => (i % 2 ? cy + (v - cy) * scale : cx + (v - cx) * scale)));
const middle = (part, x, y) => { const b = inTile(part.box, x, y); return [b.x + b.w / 2, b.y + b.h / 2]; };

// One vowel turning into another (ㅣ → ㅕ, ㅏ → ㅐ): shared strokes slide, extra
// ones grow out of the pillar or shrink back into it.
const morphVowel = (from, to, p) => {
    const n = Math.max(from.length, to.length);
    return Array.from({ length: n }, (_, i) => {
        const a = from[i]; const b = to[i];
        if (a && b && a.length === b.length) return mix(a, b, p);
        const have = a || b;
        const seed = have.map((_v, k) => (k % 2 ? have[1] : have[0])); // the point it grows from
        return a ? mix(a, seed, p) : mix(seed, b, p);
    });
};

const still = (frame, doneness = 0) => {
    const xs = row(frame.tiles);
    const tiles = []; const letters = [];
    frame.tiles.forEach((tile, t) => {
        if (tile.gap) return;
        tiles.push({ key: `t${t}`, x: xs[t], y: TOP, tint: null, tintBy: 0, glow: doneness, opacity: 1, rotate: 0, scale: 1 });
        tile.parts.forEach((part, p) => {
            const tone = frame.owners[t][p];
            const key = `l${t}-${p}`;
            if (part.slot === 'glyph') letters.push({ key, text: part.jamo, x: xs[t] + TILE / 2, y: TOP + TILE / 2, tone, opacity: 1, clip: null });
            else letters.push({ key, d: strokesAt(part, xs[t], TOP).map(strokePath), weight: part.weight * INNER, tone, opacity: 1 });
        });
    });
    return { tiles, letters };
};

const moving = (build, index, p) => {
    const { plan, tone } = build.steps[index];
    const from = build.frames[index];
    const to = build.frames[index + 1];
    const { source, sourceParts, target, targetParts, moves, gone, home } = plan;
    const adds = plan.piece !== '';

    // Two beats: the new piece slides in and docks, then the letters rearrange.
    const dock = adds ? out(within(p, 0, 0.5)) : 0;
    const merge = adds ? inOut(within(p, 0.46, 1)) : inOut(within(p, 0.08, 0.92));
    const fall = adds ? within(p, 0.02, 0.5) : within(p, 0, 0.72);

    const fromX = row(from.tiles);
    const toX = row(target);
    const standing = source.map((tile, t) => ({ tile, t })).filter(({ t }) => home[t] >= 0);
    const dockRow = row(standing.map(({ tile }) => tile));
    const dockX = [];
    standing.forEach(({ t }, i) => { dockX[t] = dockRow[i]; });

    // Where each source tile stands before the letters rearrange.
    const spots = source.map((tile, t) => {
        if (home[t] < 0) {
            const x = tile.piece ? 0 : fromX[t];
            return { x: x + fall * 26, y: TOP + fall * fall * 150, rotate: fall * 24, opacity: 1 - within(fall, 0.45, 1), falling: true };
        }
        if (tile.piece) {
            const slide = 1 - dock;
            return { x: dockX[t] + slide * 190, y: TOP - slide * 26, rotate: slide * 9, opacity: within(p, 0, 0.16), falling: false };
        }
        return { x: adds ? lerp(fromX[t], dockX[t], dock) : fromX[t], y: TOP, rotate: 0, opacity: 1, falling: false };
    });

    const pulse = Math.sin(Math.PI * merge);
    const tiles = []; const letters = [];
    const arrivals = new Map(); // target tile → how many source tiles land on it
    source.forEach((tile, t) => { if (home[t] >= 0) arrivals.set(home[t], (arrivals.get(home[t]) || 0) + 1); });
    const fusing = (t) => (arrivals.get(t) || 0) > 1;

    source.forEach((tile, t) => {
        if (tile.gap) return;
        const s = spots[t];
        const h = home[t];
        const own = tile.piece ? { tint: tone, tintBy: 1 - merge } : s.falling ? { tint: 'drop', tintBy: within(fall, 0, 0.3) } : { tint: fusing(h) ? tone : null, tintBy: fusing(h) ? pulse * 0.8 : 0 };
        tiles.push({
            key: `s${t}`, x: h >= 0 ? lerp(s.x, toX[h], merge) : s.x, y: s.y, rotate: s.rotate, opacity: s.opacity,
            scale: h >= 0 && fusing(h) ? 1 + pulse * 0.07 : 1, glow: 0, ...own,
        });
    });
    target.forEach((tile, t) => { // a tile nothing turned into
        if (tile.gap || arrivals.has(t)) return;
        const grow = within(merge, 0.35, 1);
        tiles.push({ key: `n${t}`, x: toX[t], y: TOP, rotate: 0, opacity: grow, scale: 0.6 + 0.4 * grow, tint: tone, tintBy: 1 - grow, glow: 0 });
    });

    const colorOf = (part) => (source[part.t].piece ? tone : from.owners[part.t][part.p]);
    const spin = (s) => (s.rotate ? { rotate: s.rotate, about: [s.x + TILE / 2, s.y + TILE / 2] } : {});

    moves.forEach((m) => {
        const dst = targetParts[m.to];
        const dstTone = to.owners[dst.t][dst.p];
        const x1 = toX[dst.t];
        const key = `m${m.to}`;
        if (m.from < 0) {
            const grow = within(merge, 0.35, 1);
            if (dst.slot === 'glyph') letters.push({ key, text: dst.jamo, x: x1 + TILE / 2, y: TOP + TILE / 2, tone: dstTone, opacity: grow, scale: 0.4 + 0.6 * grow });
            else {
                const [cx, cy] = middle(dst, x1, TOP);
                letters.push({ key, d: around(strokesAt(dst, x1, TOP), cx, cy, 0.3 + 0.7 * grow).map(strokePath), weight: dst.weight * INNER, tone: dstTone, opacity: grow });
            }
            return;
        }
        const src = sourceParts[m.from];
        const s = spots[src.t];
        const tint = { tone: colorOf(src), toneTo: dstTone, toneBy: merge };
        const seen = m.twin ? within(merge, 0.02, 0.2) : s.opacity;
        if (dst.slot === 'glyph') {
            const x = lerp(s.x, x1, merge) + TILE / 2;
            const y = lerp(s.y, TOP, merge) + TILE / 2;
            if (src.jamo === dst.jamo) { letters.push({ key, text: dst.jamo, x, y, opacity: seen, ...tint, ...spin(s) }); return; }
            // くwheels round to き: the row of kana rolls through the tile.
            const line = kanaRow(src.jamo, dst.jamo);
            const a = line ? line.indexOf(src.jamo) : 0;
            const b = line ? line.indexOf(dst.jamo) : 1;
            const reel = line || src.jamo + dst.jamo;
            const at = lerp(a, b, merge);
            [...reel].forEach((ch, i) => {
                const off = i - at;
                if (Math.abs(off) >= 1) return;
                letters.push({ key: `${key}-${i}`, text: ch, x, y: y + off * 78, opacity: 1 - Math.abs(off) * 0.85, squash: 1 - Math.abs(off) * 0.45, ...tint });
            });
            return;
        }
        const a = strokesAt(src, s.x, s.y);
        const b = strokesAt(dst, x1, TOP);
        const weight = lerp(src.weight, dst.weight, merge) * INNER;
        const base = { key, weight, opacity: seen, ...tint, ...(merge < 0.02 ? spin(s) : {}) };
        if (src.jamo === dst.jamo && a.every((st, i) => st.length === b[i]?.length)) {
            letters.push({ ...base, d: a.map((st, i) => strokePath(mix(st, b[i], merge))) });
        } else if (RIGHT_VOWELS.has(src.jamo) && RIGHT_VOWELS.has(dst.jamo)) {
            letters.push({ ...base, d: morphVowel(a, b, merge).map(strokePath) });
        } else { // ㄷ → ㄹ, ㅂ → 우: one fades into the other on the way
            const [ax, ay] = middle(src, s.x, s.y); const [bx, by] = middle(dst, x1, TOP);
            const mx = lerp(ax, bx, merge); const my = lerp(ay, by, merge);
            const shift = (strokes, dx, dy) => strokes.map((st) => strokePath(st.map((v, i) => v + (i % 2 ? dy : dx))));
            letters.push({ ...base, d: shift(a, mx - ax, my - ay), opacity: seen * (1 - within(merge, 0.35, 0.65)) });
            letters.push({ ...base, key: `${key}b`, d: shift(b, mx - bx, my - by), tone: dstTone, toneTo: undefined, opacity: within(merge, 0.35, 0.65) });
        }
    });

    gone.forEach((g) => {
        const src = sourceParts[g.part];
        const s = spots[src.t];
        const key = `g${g.part}`;
        const color = colorOf(src);
        if (g.tile === undefined) { // goes down with its tile
            const look = { tone: color, toneTo: 'drop', toneBy: within(fall, 0, 0.3), opacity: s.opacity, ...spin(s) };
            if (src.slot === 'glyph') letters.push({ key, text: src.jamo, x: s.x + TILE / 2, y: s.y + TILE / 2, ...look });
            else letters.push({ key, d: strokesAt(src, s.x, s.y).map(strokePath), weight: src.weight * INNER, ...look });
            return;
        }
        if (src.slot === 'glyph') return;
        const strokes = strokesAt(src, s.x, s.y);
        const [cx, cy] = middle(src, s.x, s.y);
        const silent = src.jamo === 'ㅇ';
        let dx; let dy; let opacity; let scale;
        if (g.into >= 0) { // melts into the letter that took its place
            const [bx, by] = middle(targetParts[g.into], toX[g.tile], TOP);
            dx = (bx - cx) * merge; dy = (by - cy) * merge;
            opacity = 1 - within(merge, 0.55, 0.95); scale = 1 - merge * 0.25;
        } else { // the silent ㅇ floats off, a lost consonant drops out
            dx = (toX[g.tile] - s.x) * merge * 0.6;
            dy = silent ? -78 * merge : 96 * merge * merge;
            opacity = 1 - within(merge, 0.35, 0.95); scale = silent ? 1 - merge * 0.45 : 1;
        }
        letters.push({
            key, weight: src.weight * INNER, tone: color, toneTo: silent || g.into >= 0 ? undefined : 'drop', toneBy: merge, opacity: opacity * s.opacity,
            d: around(strokes, cx, cy, scale).map((st) => strokePath(st.map((v, i) => v + (i % 2 ? dy : dx)))),
        });
    });

    return { tiles, letters };
};

// done: 0..1, lights the finished word up.
export const drawBuild = (build, t, done = 0) => {
    const last = build.frames.length - 1;
    const at = Math.min(last, Math.max(0, t));
    const index = Math.floor(at + 1e-6);
    const p = at - index;
    if (p < 1e-3 || index >= last) return still(build.frames[Math.min(index, last)], index >= last ? done : 0);
    return moving(build, index, p);
};
