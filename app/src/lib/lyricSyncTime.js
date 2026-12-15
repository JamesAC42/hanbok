// Which lyric line is being sung at a moment of the song, from the timings the
// server stores on a song (server/services/lyricSync.js):
//   synced = { lines: [[lineNumber, seconds], ...], offset }
// offset (admin) and nudge (this visitor's "Earlier/Later" presses) shift every line.

// The page line sung at `t` seconds, or null before the first line.
export function lineAt(synced, t, nudge = 0) {
    const lines = synced?.lines;
    if (!Array.isArray(lines) || !lines.length || t == null || Number.isNaN(t)) return null;
    const shift = (Number(synced.offset) || 0) + (Number(nudge) || 0);
    let lo = 0;
    let hi = lines.length - 1;
    let found = -1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (lines[mid][1] + shift <= t + 0.15) { found = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return found < 0 ? null : lines[found][0];
}

// The second a page line starts in the video (for "play from this line"), or null.
export function timeOfLine(synced, lineNumber, nudge = 0) {
    const hit = (synced?.lines || []).find(([n]) => n === lineNumber);
    if (!hit) return null;
    return Math.max(0, hit[1] + (Number(synced.offset) || 0) + (Number(nudge) || 0));
}

// The timed songs worth offering the player for: enough lines to follow along.
export const canFollow = (synced) => Array.isArray(synced?.lines) && synced.lines.length >= 4;
