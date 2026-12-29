// Horang can put interactive parts in a reply: fenced ```part blocks, each
// with one JSON object (server/llm/prompt_tutor_parts.js says how he writes
// them, components/tutor/parts draws them). This splits a reply into Markdown
// and parts, and drops any part that isn't usable, so a bad one never shows as
// raw JSON.

const NO_SPACES = new Set(['ja', 'zh', 'zh-TW']);

const str = (v, max = 400) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null);
const list = (v, min, max) => (Array.isArray(v) && v.length >= min && v.length <= max ? v : null);
const all = (items) => (items && items.every(Boolean) ? items : null);

// The model often marks more than it changed ("를 봐요." for 봐요). Whole words
// and end punctuation that didn't change go back to plain text.
export function tightenChange({ was, now, why }) {
    let head = '';
    let tail = '';
    const end = was.match(/[\s.,!?。、，！？]+$/)?.[0];
    if (end && now.endsWith(end) && was !== end && now !== end) {
        tail = end;
        was = was.slice(0, -end.length);
        now = now.slice(0, -end.length);
    }
    for (;;) {
        const word = was.match(/^\s*\S+\s+|^\s+/)?.[0];
        if (!word || word.length >= was.length || !now.startsWith(word) || word.length >= now.length) break;
        head += word;
        was = was.slice(word.length);
        now = now.slice(word.length);
    }
    return [head, { was, now, why }, tail].filter((p) => p !== '');
}

// A learner's sentence keeps its own spacing, so this one doesn't trim.
const raw = (v, max = 400) => (typeof v === 'string' && v.length <= max ? v : null);

const CHECKS = {
    sentence(d) {
        const words = all(list(d.words, 2, 24)?.map((w) => str(w?.t, 60) && { t: str(w.t, 60), r: str(w.r, 80), m: str(w.m, 80) || '', n: str(w.n, 200) }));
        return words && { en: str(d.en), words };
    },
    tone(d) {
        const levels = all(list(d.levels, 2, 4)?.map((l) => str(l?.t) && str(l.who, 60) && { who: str(l.who, 60), t: str(l.t), r: str(l.r), n: str(l.n, 200) }));
        return levels && { en: str(d.en), levels };
    },
    compare(d) {
        const items = all(list(d.items, 2, 3)?.map((i) => str(i?.form, 60) && str(i.t) && { form: str(i.form, 60), when: str(i.when, 160) || '', t: str(i.t), r: str(i.r), en: str(i.en) }));
        return items && { items };
    },
    check(d) {
        const options = all(list(d.options, 2, 4)?.map((o) => str(o, 120)));
        const answer = Number.isInteger(d.answer) && options?.[d.answer] ? d.answer : null;
        if (!options || answer === null || !str(d.q) || new Set(options).size !== options.length) return null;
        return { ask: str(d.ask, 160) || 'Which one fits?', q: str(d.q), en: str(d.en), options, answer, why: options.map((_, i) => str(d.why?.[i], 240) || '') };
    },
    build(d) {
        const tiles = all(list(d.tiles, 3, 9)?.map((t) => str(t, 60)));
        if (!tiles || !str(d.en)) return null;
        const key = [...tiles].sort().join('\n');
        // Another order only counts if it uses the same tiles.
        const also = (Array.isArray(d.also) ? d.also : []).filter((o) => Array.isArray(o) && o.every((t) => typeof t === 'string') && [...o].map((t) => t.trim()).sort().join('\n') === key).map((o) => o.map((t) => t.trim()));
        return { en: str(d.en), tiles, also, n: str(d.n, 240) };
    },
    write(d) {
        return str(d.ask) && { ask: str(d.ask), use: str(d.use, 80), hint: str(d.hint, 120) };
    },
    fix(d) {
        const parts = list(d.parts, 1, 40)?.map((p) => {
            if (typeof p === 'string') return p;
            const was = raw(p?.was ?? ''); const now = raw(p?.now ?? '');
            if (was === null || now === null || (!was && !now)) return null;
            return was === now ? now : { was, now, why: str(p.why, 240) || '' };
        });
        if (!all(parts?.map((p) => p !== null))) return null;
        return { en: str(d.en), parts: parts.flatMap((p) => (typeof p === 'string' ? p : tightenChange(p))).filter((p) => p !== '') };
    },
    words(d) {
        const items = all(list(d.items, 1, 8)?.map((w) => str(w?.t, 60) && str(w.m, 120) && { t: str(w.t, 60), r: str(w.r, 80), m: str(w.m, 120) }));
        return items && { items };
    },
    next(d) {
        const asks = all(list(d.asks, 1, 4)?.map((a) => str(a, 160)));
        return asks && { asks: asks.slice(0, 3) };
    },
};

export const PART_KINDS = Object.keys(CHECKS);

export function readPart(json) {
    let data;
    try { data = JSON.parse(json); } catch { return null; }
    if (!data || typeof data !== 'object' || !CHECKS[data.kind]) return null;
    const clean = CHECKS[data.kind](data);
    return clean ? { kind: data.kind, ...clean } : null;
}

// How words of this language join up into a sentence.
export const joiner = (language) => (NO_SPACES.has(language) ? '' : ' ');

// Splits a reply into [{ type: 'text', text } | { type: 'part', part } |
// { type: 'waiting', kind }]. `waiting` is a part still being written, so the
// page can hold its place while the reply streams in.
export function splitReply(content, { streaming = false } = {}) {
    const out = [];
    const text = (t) => { if (t.trim()) out.push({ type: 'text', text: t.trim() }); };
    const open = /```part[^\S\n]*\n?/g;
    let at = 0;
    let m;
    while ((m = open.exec(content))) {
        text(content.slice(at, m.index));
        const start = m.index + m[0].length;
        const end = content.indexOf('```', start);
        if (end < 0) {
            if (streaming) out.push({ type: 'waiting', kind: content.slice(start).match(/"kind"\s*:\s*"(\w+)"/)?.[1] || null });
            return out;
        }
        const part = readPart(content.slice(start, end));
        if (part) out.push({ type: 'part', part });
        at = end + 3;
        open.lastIndex = at;
    }
    let rest = content.slice(at);
    // Don't flash a half-written fence at the end of a stream.
    if (streaming) rest = rest.replace(/\n?`{1,3}(p(a(r(t)?)?)?)?$/, '');
    text(rest);
    return out;
}

// Is this word in the sentence the chat is about? A saved word keeps its
// sentence only then: the review email asks about the word inside it.
export const isWordOf = (word, sentence) => !!word && !!sentence && (
    (sentence.text || '').includes(word)
    || (sentence.analysis?.components || []).some((c) => c.dictionary_form === word || c.text === word)
);
