// The sentence someone typed when they hit the weekly limit. The limit popup
// shows it ("your sentence is waiting"), and after checkout the success page
// offers to break it down right away. Kept for a day.
const KEY = 'hanbok_waiting_sentence';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const saveWaitingSentence = (text, language) => {
    const clean = String(text || '').trim().slice(0, 1000);
    if (!clean) return;
    try { localStorage.setItem(KEY, JSON.stringify({ text: clean, language, at: Date.now() })); } catch {}
};

export const readWaitingSentence = () => {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (!saved?.text || Date.now() - Number(saved.at || 0) > MAX_AGE_MS) return null;
        return saved;
    } catch { return null; }
};

export const clearWaitingSentence = () => {
    try { localStorage.removeItem(KEY); } catch {}
};

// Hands the sentence to the analyzer, which runs it on load (SentenceAnalyzer).
export const queueWaitingSentence = (saved) => {
    try {
        localStorage.setItem('pendingAnalysis', saved.text);
        localStorage.setItem('pendingAnalysisRun', '1');
    } catch {}
    clearWaitingSentence();
};
