// Character-level diff for the "Fixed" and "Native" rows: which characters
// of the new sentence are not in the learner's answer. LCS on characters is
// fine for one sentence (a few hundred characters at most).
export function insertedRuns(from, to) {
    const a = Array.from(from || '');
    const b = Array.from(to || '');
    const n = a.length;
    const m = b.length;
    if (!m) return [];
    if (n * m > 160000) return [{ text: b.join(''), added: false }];
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
            dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
    }
    const flags = new Array(m).fill(true);
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
        if (a[i] === b[j]) { flags[j] = false; i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
    }
    // Whitespace and punctuation never count as a change on their own.
    b.forEach((ch, k) => { if (/[\s\p{P}]/u.test(ch)) flags[k] = false; });
    const runs = [];
    b.forEach((ch, k) => {
        const last = runs[runs.length - 1];
        if (last && last.added === flags[k]) last.text += ch;
        else runs.push({ text: ch, added: flags[k] });
    });
    return runs;
}

// Split the answer into plain text and marked spans for each anchored error.
export function markedSegments(answer, errors = []) {
    const marks = errors.filter((e) => Number.isInteger(e.start) && Number.isInteger(e.end) && e.end > e.start)
        .sort((x, y) => x.start - y.start);
    const out = [];
    let pos = 0;
    for (const e of marks) {
        if (e.start < pos) continue;
        if (e.start > pos) out.push({ text: answer.slice(pos, e.start) });
        out.push({ text: answer.slice(e.start, e.end), error: e });
        pos = e.end;
    }
    if (pos < answer.length) out.push({ text: answer.slice(pos) });
    return out;
}

export const sameSentence = (a, b) => String(a || '').replace(/[\s\p{P}]/gu, '') === String(b || '').replace(/[\s\p{P}]/gu, '');
