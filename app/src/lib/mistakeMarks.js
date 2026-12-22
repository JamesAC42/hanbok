// Mistakes a breakdown found in the learner's own writing
// (analysis.sentence.mistakes: [{ wrong, fix, why }]).

const clean = (s) => (typeof s === 'string' ? s.trim() : '');

export function usableMistakes(sentence) {
    const list = Array.isArray(sentence?.mistakes) ? sentence.mistakes : [];
    return list
        // Grammar labels sometimes leak in as object_particle; show them as words.
        .map((m) => ({ wrong: clean(m?.wrong), fix: clean(m?.fix), why: clean(m?.why).replace(/([a-z])_([a-z])/g, '$1 $2') }))
        .filter((m) => m.wrong && m.fix && m.wrong !== m.fix);
}

// Split text into pieces, marking where each part appears. Parts are looked
// for in order, each after the last one found, so the same word twice is
// marked where it was meant. A part that isn't in the text is skipped.
export function markParts(text, parts) {
    const source = String(text || '');
    const spans = [];
    let from = 0;
    for (const part of parts || []) {
        if (!part) continue;
        let at = source.indexOf(part, from);
        if (at === -1) at = source.indexOf(part);
        if (at === -1) continue;
        const end = at + part.length;
        if (spans.some(([s, e]) => at < e && end > s)) continue;
        spans.push([at, end]);
        from = end;
    }
    spans.sort((a, b) => a[0] - b[0]);
    const out = [];
    let pos = 0;
    for (const [s, e] of spans) {
        if (s > pos) out.push({ text: source.slice(pos, s), mark: false });
        out.push({ text: source.slice(s, e), mark: true });
        pos = e;
    }
    if (pos < source.length) out.push({ text: source.slice(pos), mark: false });
    return out;
}

const bare = (s) => String(s || '').replace(/[\s.,!?。、！？…~"'“”「」]+/g, '');

// A natural version the breakdown suggested (analysis.sentence.natural), or
// null when it is missing or says nothing new next to the input and its fix.
export function usableNatural(sentence) {
    const n = sentence?.natural;
    const text = clean(n?.text);
    if (!text) return null;
    if (bare(text) === bare(sentence?.original) || bare(text) === bare(sentence?.corrected)) return null;
    return { text, why: clean(n?.why).replace(/([a-z])_([a-z])/g, '$1 $2') };
}

// Mark the words of `to` that `from` doesn't have, so a reader sees what
// changed. Words are space-separated (Korean); text without spaces (Japanese)
// is compared as one piece and left unmarked.
export function changedWords(from, to) {
    const text = String(to || '');
    const pieces = text.split(/(\s+)/).filter(Boolean);
    if (pieces.length < 2) return [{ text, mark: false }];
    const had = new Set(String(from || '').split(/\s+/).map(bare).filter(Boolean));
    return pieces.map((p) => ({ text: p, mark: !/^\s+$/.test(p) && !had.has(bare(p)) }));
}
