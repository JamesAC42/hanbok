// Breakdowns from before Dec 2026 describe each conjugation step in words only
// ("Remove -다 from 오다", "오 + 았 contracts to 왔-"). This reads the word's shape
// after each step out of that text. When a step doesn't say, its form is null
// and the caller folds its text into the next step that does.
import { splitSyllable } from './hangulStrokes.js';

const letters = (text) => [...text].flatMap((ch) => {
    const s = splitSyllable(ch);
    return s ? [s.cho, s.jung, ...(s.jong ? [s.jong] : [])] : [ch];
});

const sharedStart = (a, b) => {
    let n = 0;
    while (n < a.length && n < b.length && a[n] === b[n]) n += 1;
    return n;
};

// Edit distance between two forms, in letters.
const distance = (from, to) => {
    const a = letters(from); const b = letters(to);
    let row = b.map((_, j) => j + 1);
    row.unshift(0);
    a.forEach((x, i) => {
        const next = [i + 1];
        b.forEach((y, j) => next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (x === y ? 0 : 1))));
        row = next;
    });
    return row[b.length];
};

const SCRIPT = {
    ko: { word: /[가-힣]+/g, ending: '다' },
    ja: { word: /[\u4e00-\u9fff々\u3040-\u30ffー]+/g, ending: '' },
};
const RESULT = /(?:→|->|=>|⇒|:|=)\s*[^→:=]*$/; // what follows the last arrow or colon

const wordsIn = (text, script) => {
    const out = [];
    for (const m of (text || '').matchAll(script.word)) {
        const before = text.slice(Math.max(0, m.index - 2), m.index);
        if (/[-~〜]$/.test(before) || /\+\s?$/.test(before)) continue; // an ending: -았-, + 어
        out.push(m[0]);
    }
    return out;
};

export const formsFromText = (steps, first, last, language) => {
    const script = SCRIPT[language];
    if (!script) return steps.map(() => null);
    const stem = script.ending && first.endsWith(script.ending) && first.length > 1 ? first.slice(0, -1) : first;

    // A word in the text is a stage of this word if it starts like the
    // dictionary form or like the form in the sentence.
    const belongs = (word) => {
        if (word.length > Math.max(first.length, last.length) + 1) return false;
        if (language !== 'ko') return word[0] === first[0] || word[0] === last[0];
        if (/^[았었였겠]$/.test(word) && !last.startsWith(word)) return false; // the ending in "없 + 었"
        const w = letters(word);
        if (w.length < letters(stem).length - 1) return false; // 어 in 어리 + 어
        const need = Math.min(2, letters(stem).length);
        return Math.max(sharedStart(w, letters(stem)), sharedStart(w, letters(last))) >= need;
    };
    const pick = (text, prev) => {
        const found = wordsIn(text, script).filter(belongs);
        const fresh = found.filter((w) => w !== first && w !== prev);
        return fresh[fresh.length - 1] || null;
    };

    // Every step should bring the word closer to how it stands in the sentence.
    const closer = (form, prev) => distance(form, last) <= distance(prev, last) + (prev === first ? 1 : 0);

    const forms = [];
    let prev = first;
    steps.forEach((step, i) => {
        const result = (step.title.match(RESULT) || [''])[0];
        // "어려 + 서" with no result names the word before this step, so it is
        // what the step above made.
        const before = result ? null : wordsIn((step.title.match(/^[^+]+(?=\+)/) || [''])[0], script).filter(belongs).pop();
        if (before && before !== prev && before !== first && i > 0 && !forms[i - 1] && closer(before, prev)) {
            forms[i - 1] = before;
            prev = before;
        }
        const title = step.title.replace(result, '').slice(before ? step.title.indexOf('+') : 0);
        const form = pick(result, prev) || pick(title, prev) || pick(step.text, prev);
        const good = form && form !== before && closer(form, prev);
        forms.push(good ? form : null);
        if (good) prev = form;
    });
    return forms;
};
