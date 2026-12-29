// Draws a word build (lib/wordBuild.js) at any point t: 0 is the dictionary
// form, 1 the word after its first step, 1.5 halfway into the second. Returns
// plain numbers and path data, so React, a test or a video can use the same
// picture. Units: a tile is 100 wide.
import { partStrokes, strokePath, RIGHT_VOWELS } from './hangulStrokes.js';
import { kanaRow } from './wordBuild.js';

export const TILE = 100;
const GAP = 12;
const SPACE = 34;
const TOP = 0; // y of the tiles
export const VIEW_TOP = -14;
export const VIEW_HEIGHT = 134; // a row of tiles with a little air; letters may fly outside it
const PAD = 9; // a letter block sits this far inside its tile
const INNER = (TILE - PAD * 2) / 100;

const clamp = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, p) => a + (b - a) * p;
const inOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - ((-2 * p + 2) ** 3) / 2);
// Pulls back a little, snaps across and overshoots.
const snap = (p) => {
    const c = 1.9;
    if (p <= 0 || p >= 1) return clamp(p);
    return p < 0.5 ? ((2 * p) ** 2 * ((c + 1) * 2 * p - c)) / 2 : ((2 * p - 2) ** 2 * ((c + 1) * (p * 2 - 2) + c) + 2) / 2;
};
// A knock that rings out: 0 until u > 0, then a dying wobble.
const ring = (u, speed = 5.5) => (u <= 0 ? 0 : Math.exp(-11 * u) * Math.sin(2 * Math.PI * speed * u));
// Up and back down once.
const hop = (u, long) => (u <= 0 || u >= long ? 0 : Math.sin((Math.PI * u) / long));
const flash = (u) => (u <= 0 ? 0 : Math.exp(-10 * u));
const chance = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }; // same burst every time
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

// How a tile (and the letters on it) is thrown about: moved by dx, dy and
// squashed by sx, sy against its own bottom edge.
const pose = (x, dx, dy, sx, sy) => ({ cx: x + TILE / 2, cy: TOP + TILE + 7, dx, dy, sx, sy });

// done runs 0 → 1 once the word is finished: the tiles jump one after another
// and take the colour of the step that brought them.
const still = (frame, done = 0) => {
    const xs = row(frame.tiles);
    const tiles = []; const letters = []; const sparks = [];
    const wait = Math.min(0.09, 0.4 / frame.tiles.length);
    frame.tiles.forEach((tile, t) => {
        if (tile.gap) return;
        const u = done >= 1 ? 0 : done - t * wait;
        const land = ring(u - 0.3, 3.5);
        const body = done > 0 && done < 1 ? pose(xs[t], 0, -30 * hop(u, 0.3), 1 + land * 0.16, 1 - land * 0.2) : null;
        const lit = done >= 1 ? 1 : within(u, 0.05, 0.3);
        const tones = frame.owners[t];
        tiles.push({ key: `t${t}`, x: xs[t], y: TOP, tint: tones[tones.length - 1], tintBy: 0, glow: done > 0 ? lit : 0, opacity: 1, rotate: 0, scale: 1, pose: body });
        tile.parts.forEach((part, p) => {
            const key = `l${t}-${p}`;
            if (part.slot === 'glyph') letters.push({ key, text: part.jamo, x: xs[t] + TILE / 2, y: TOP + TILE / 2, tone: tones[p], opacity: 1, pose: body });
            else letters.push({ key, d: strokesAt(part, xs[t], TOP).map(strokePath), weight: part.weight * INNER, tone: tones[p], opacity: 1, pose: body });
        });
    });
    if (done > 0 && done < 1) {
        const tones = [...new Set(frame.owners.flat())];
        const half = -xs[0] || TILE / 2;
        for (let i = 0; i < 22; i += 1) { // confetti in the word's own colours
            const u = within(done, 0.04 + chance(i) * 0.12, 1);
            const side = chance(i + 40) * 2 - 1;
            const size = 7 + chance(i + 80) * 7;
            sparks.push({
                key: `c${i}`, kind: 'bit', tone: tones[i % tones.length], w: size, h: size * (i % 3 ? 0.55 : 1), r: i % 3 ? 2 : size / 2,
                x: side * half * 0.9 + side * u * 130, y: TOP + 30 - u * (190 + chance(i + 120) * 130) + u * u * 330,
                rotate: u * 540 * side, opacity: u <= 0 ? 0 : 1 - within(u, 0.6, 1),
            });
        }
    }
    return { tiles, letters, sparks, hit: done > 0 && done < 1 ? Math.sin(Math.PI * done) : 0 };
};

const moving = (build, index, p) => {
    const { plan, tone, kind } = build.steps[index];
    const from = build.frames[index];
    const to = build.frames[index + 1];
    const { source, sourceParts, target, targetParts, moves, gone, home } = plan;
    const adds = plan.piece !== '';

    const fromX = row(from.tiles);
    const toX = row(target);
    const standing = source.map((tile, t) => ({ tile, t })).filter(({ t }) => home[t] >= 0);
    const dockRow = row(standing.map(({ tile }) => tile));
    const dockX = [];
    standing.forEach(({ t }, i) => { dockX[t] = dockRow[i]; });
    const arrivals = new Map(); // target tile → how many source tiles land on it
    source.forEach((tile, t) => { if (home[t] >= 0) arrivals.set(home[t], (arrivals.get(home[t]) || 0) + 1); });
    const fusing = (t) => (arrivals.get(t) || 0) > 1;

    /* The beats of a step. A new piece shoots in and knocks into the word, one
       tile after another, then the letters that fuse snap together. A lost
       ending shakes loose and drops, then the rest closes up. */
    const flying = source.map((tile, t) => t).filter((t) => source[t].piece && home[t] >= 0);
    const apart = Math.min(0.055, 0.16 / Math.max(1, flying.length));
    const lands = new Map(flying.map((t, k) => [t, 0.25 + k * apart]));
    const beat = adds ? [0.47, 0.68] : kind === 'drop' ? [0.36, 0.62] : [0.14, 0.52];
    const turn = within(p, ...beat);
    const merge = inOut(turn); // for colours and fades
    const slide = snap(turn); // for places: it overshoots
    const strike = lerp(beat[0], beat[1], 0.72);
    const loose = adds ? within(p, 0, 0.1) : within(p, 0.02, 0.22);
    const fall = adds ? within(p, 0.1, 0.5) : within(p, 0.22, 0.72);
    const rest = 1 - within(p, 0.86, 1); // everything is quiet by the end
    const dock = adds ? inOut(within(p, 0.02, 0.25)) : 0;

    // Tiles where letters actually change, so that's where it sparks.
    const struck = new Set([...arrivals.keys()].filter(fusing));
    moves.forEach((m) => { if (m.from < 0 || sourceParts[m.from].jamo !== targetParts[m.to].jamo) struck.add(targetParts[m.to].t); });
    const farFrom = (h) => Math.min(9, ...[...struck].map((s) => Math.abs(s - h)));

    const shove = (t, h, x) => {
        let dx = 0; let sx = 1; let sy = 1; let dy = 0;
        lands.forEach((at, k) => { // the knock travels down the row
            const far = Math.abs(k - t);
            const knock = (ring(p - at - far * 0.016) * rest) / (1 + far * 0.45);
            dx -= knock * 26;
            sx -= knock * 0.13; sy += knock * 0.1;
        });
        if (!adds && kind === 'drop') dx -= (ring(p - 0.22) * rest * 16) / (1 + Math.abs(source.length - 1 - t) * 0.5);
        if (struck.size) {
            const far = farFrom(h);
            const u = p - strike - far * 0.022;
            const size = far ? 0.3 / far : 1;
            dy -= hop(u, 0.13) * 24 * size;
            const thud = ring(u - 0.13, 5) * rest * size;
            sx += thud * 0.24; sy -= thud * 0.3;
        }
        return pose(x, dx, dy, sx, sy);
    };

    // Where each source tile stands before the letters rearrange.
    const spots = source.map((tile, t) => {
        if (home[t] < 0) {
            const x = tile.piece ? 0 : fromX[t];
            const shake = Math.sin(loose * Math.PI * 5) * 7 * (1 - fall);
            return { x: x + loose * 5 + fall * 74, y: TOP - loose * 9 - fall * 95 + fall * fall * 330, rotate: shake + loose * 6 + fall * 82, opacity: 1 - within(fall, 0.55, 0.95), falling: true };
        }
        if (tile.piece) {
            const at = lands.get(t);
            const u = within(p, at - 0.23, at);
            const away = 1 - u ** 1.9; // picks up speed until it hits
            return { x: dockX[t] + away * 300, y: TOP - Math.sin(Math.PI * u) * 30 - away * 24, rotate: away * 22, opacity: within(u, 0, 0.3), falling: false, away, u };
        }
        return { x: adds ? lerp(fromX[t], dockX[t], dock) : fromX[t], y: TOP, rotate: 0, opacity: 1, falling: false };
    });

    const pulse = Math.sin(Math.PI * merge);
    const tiles = []; const letters = []; const sparks = [];
    const shoves = source.map((tile, t) => (home[t] < 0 ? null : shove(t, home[t], lerp(spots[t].x, toX[home[t]], slide))));
    const settled = (h) => shove(h, h, toX[h]);

    source.forEach((tile, t) => {
        if (tile.gap) return;
        const s = spots[t];
        const h = home[t];
        const own = tile.piece ? { tint: tone, tintBy: 1 - merge } : s.falling ? { tint: 'drop', tintBy: loose } : { tint: struck.has(h) ? tone : null, tintBy: struck.has(h) ? pulse * 0.8 : 0 };
        tiles.push({ key: `s${t}`, x: h >= 0 ? lerp(s.x, toX[h], slide) : s.x, y: s.y, rotate: s.rotate, opacity: s.opacity, scale: 1, glow: 0, pose: shoves[t], ...own });
        if (tile.piece && s.u > 0.12 && s.u < 1) { // speed lines
            [18, 46, 76].forEach((dy, i) => {
                const long = (26 + chance(t * 3 + i) * 46) * s.u;
                const x = s.x + TILE + 14 + i * 5;
                sparks.push({ key: `v${t}-${i}`, kind: 'line', x1: x, y1: s.y + dy, x2: x + long, y2: s.y + dy - long * 0.16, width: 5, tone, opacity: 0.55 * within(s.u, 0.12, 0.45) });
            });
        }
    });
    target.forEach((tile, t) => { // a tile nothing turned into
        if (tile.gap || arrivals.has(t)) return;
        const grow = within(slide, 0.35, 1);
        tiles.push({ key: `n${t}`, x: toX[t], y: TOP, rotate: 0, opacity: grow, scale: 0.6 + 0.4 * grow, tint: tone, tintBy: 1 - grow, glow: 0, pose: settled(t) });
    });

    /* Sparks where the piece knocks in and where letters fuse. */
    lands.forEach((when, t) => {
        const u = within(p, when, when + 0.15);
        if (u <= 0 || u >= 1 || t === 0) return;
        const x = dockX[t] - GAP / 2;
        [[-1, -0.5], [-1, 0.25], [1, -0.5], [1, 0.25], [0, -0.5], [0, 0.5]].forEach(([side, lean], i) => {
            const up = lean < 0 ? -1 : 1;
            const angle = side ? up * (Math.PI / 2 - side * 0.55) : (up * Math.PI) / 2;
            const y = up < 0 ? TOP - 6 : TOP + TILE + 12;
            const far = 8 + 34 * (1 - (1 - u) ** 2); const long = 16 * (1 - u);
            sparks.push({ key: `k${t}-${i}`, kind: 'line', x1: x + Math.cos(angle) * far, y1: y + Math.sin(angle) * far, x2: x + Math.cos(angle) * (far + long), y2: y + Math.sin(angle) * (far + long), width: 6 * (1 - u * 0.5), tone, opacity: 1 - u * u });
        });
    });
    struck.forEach((h) => {
        const u = within(p, strike, strike + 0.24);
        if (u <= 0 || u >= 1) return;
        const open = 1 - (1 - u) ** 3;
        const grow = 8 + open * 34;
        sparks.push({ key: `r${h}`, kind: 'ring', x: toX[h] - grow, y: TOP - grow, w: TILE + grow * 2, h: TILE + 7 + grow * 2, r: 24 + grow * 0.7, width: 9 * (1 - u), tone, opacity: 1 - u });
        for (let i = 0; i < 9; i += 1) {
            const angle = ((i + chance(h * 9 + i) * 0.6) / 9) * Math.PI * 2;
            const far = 58 + open * (42 + chance(h * 9 + i + 50) * 34);
            const size = (5 + chance(i + 20) * 7) * (1 - u * 0.7);
            sparks.push({ key: `d${h}-${i}`, kind: 'bit', x: toX[h] + TILE / 2 + Math.cos(angle) * far, y: TOP + TILE / 2 + Math.sin(angle) * far * 0.86, w: size, h: size, r: size / 2, rotate: 0, tone, opacity: 1 - u * u });
        }
    });
    if (kind === 'drop' && !adds) { // the snap where the ending breaks off
        const u = within(p, 0.22, 0.36);
        const t = home.findIndex((h) => h < 0);
        if (u > 0 && u < 1 && t > 0) [-1, 0, 1].forEach((k) => {
            const angle = -Math.PI / 2 + k * 0.6; const far = 6 + 34 * u; const x = fromX[t] - GAP / 2;
            sparks.push({ key: `b${k}`, kind: 'line', x1: x + Math.cos(angle) * far, y1: TOP - 4 + Math.sin(angle) * far, x2: x + Math.cos(angle) * (far + 15 * (1 - u)), y2: TOP - 4 + Math.sin(angle) * (far + 15 * (1 - u)), width: 6 * (1 - u * 0.5), tone: 'drop', opacity: 1 - u * u });
        });
    }
    const hit = Math.max(struck.size ? flash(p - strike) : 0, 0.7 * flash(p - 0.25) * (adds ? 1 : 0)) * rest;

    const colorOf = (part) => (source[part.t].piece ? tone : from.owners[part.t][part.p]);
    const spin = (s) => (s.rotate ? { rotate: s.rotate, about: [s.x + TILE / 2, s.y + TILE / 2] } : {});

    moves.forEach((m) => {
        const dst = targetParts[m.to];
        const dstTone = to.owners[dst.t][dst.p];
        const x1 = toX[dst.t];
        const key = `m${m.to}`;
        if (m.from < 0) {
            const grow = within(merge, 0.35, 1);
            const body = settled(dst.t);
            if (dst.slot === 'glyph') letters.push({ key, text: dst.jamo, x: x1 + TILE / 2, y: TOP + TILE / 2, tone: dstTone, opacity: grow, scale: 0.4 + 0.6 * grow, pose: body });
            else {
                const [cx, cy] = middle(dst, x1, TOP);
                letters.push({ key, d: around(strokesAt(dst, x1, TOP), cx, cy, 0.3 + 0.7 * grow).map(strokePath), weight: dst.weight * INNER, tone: dstTone, opacity: grow, pose: body });
            }
            return;
        }
        const src = sourceParts[m.from];
        const s = spots[src.t];
        const tint = { tone: colorOf(src), toneTo: dstTone, toneBy: merge, pose: s.falling ? null : shove(src.t, dst.t, lerp(s.x, x1, slide)) };
        const seen = m.twin ? within(merge, 0.02, 0.2) : s.opacity;
        if (dst.slot === 'glyph') {
            const x = lerp(s.x, x1, slide) + TILE / 2;
            const y = lerp(s.y, TOP, slide) + TILE / 2;
            if (src.jamo === dst.jamo) { letters.push({ key, text: dst.jamo, x, y, opacity: seen, ...tint, ...spin(s) }); return; }
            // く wheels round to き: the row of kana rolls through the tile.
            const line = kanaRow(src.jamo, dst.jamo);
            const a = line ? line.indexOf(src.jamo) : 0;
            const b = line ? line.indexOf(dst.jamo) : 1;
            const reel = line || src.jamo + dst.jamo;
            const at = lerp(a, b, slide);
            [...reel].forEach((ch, i) => {
                const off = i - at;
                if (Math.abs(off) >= 1) return;
                const round = (off * Math.PI) / 2; // round a barrel, so nothing leaves the tile
                letters.push({ key: `${key}-${i}`, text: ch, x, y: y + Math.sin(round) * 40, opacity: Math.cos(round) ** 1.5, squash: Math.max(0.05, Math.cos(round)), ...tint });
            });
            return;
        }
        const a = strokesAt(src, s.x, s.y);
        const b = strokesAt(dst, x1, TOP);
        const weight = lerp(src.weight, dst.weight, merge) * INNER;
        const base = { key, weight, opacity: seen, ...tint, ...(merge < 0.02 ? spin(s) : {}) };
        if (src.jamo === dst.jamo && a.every((st, i) => st.length === b[i]?.length)) {
            letters.push({ ...base, d: a.map((st, i) => strokePath(mix(st, b[i], slide))) });
        } else if (RIGHT_VOWELS.has(src.jamo) && RIGHT_VOWELS.has(dst.jamo)) {
            letters.push({ ...base, d: morphVowel(a, b, slide).map(strokePath) });
        } else { // ㄷ → ㄹ, ㅂ → 우: one fades into the other on the way
            const [ax, ay] = middle(src, s.x, s.y); const [bx, by] = middle(dst, x1, TOP);
            const mx = lerp(ax, bx, slide); const my = lerp(ay, by, slide);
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
        const body = s.falling ? null : shoves[src.t];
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
            key, weight: src.weight * INNER, tone: color, toneTo: silent || g.into >= 0 ? undefined : 'drop', toneBy: merge, opacity: opacity * s.opacity, pose: body,
            d: around(strokes, cx, cy, scale).map((st) => strokePath(st.map((v, i) => v + (i % 2 ? dy : dx)))),
        });
    });

    return { tiles, letters, sparks, hit };
};

// Everything a frame needs: tiles, the letters on them, sparks in front, and
// hit (0..1), how hard something just landed, for lighting the stage.
// done: 0..1 plays the finish; 1 leaves the word lit.
export const drawBuild = (build, t, done = 0) => {
    const last = build.frames.length - 1;
    const at = Math.min(last, Math.max(0, t));
    const index = Math.floor(at + 1e-6);
    const p = at - index;
    if (p < 1e-3 || index >= last) return still(build.frames[Math.min(index, last)], index >= last ? done : 0);
    return moving(build, index, p);
};
