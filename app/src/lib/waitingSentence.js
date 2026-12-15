// The sentence someone typed when they hit the weekly limit. The limit popup
// shows it ("your sentence is waiting"), and after checkout the success page
// opens it in the analyzer, filled in and editable, in the language it was
// typed in. Tied to the account that typed it, kept for a day, and cleared
// only once that sentence's breakdown succeeds.
const KEY = 'hanbok_waiting_sentence';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const saveWaitingSentence = (text, language, userId) => {
    const clean = String(text || '').trim().slice(0, 1000);
    if (!clean || userId == null) return;
    try { localStorage.setItem(KEY, JSON.stringify({ text: clean, language, userId, at: Date.now() })); } catch {}
};

export const readWaitingSentence = (userId) => {
    if (userId == null) return null;
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (!saved?.text || Date.now() - Number(saved.at || 0) > MAX_AGE_MS) return null;
        if (String(saved.userId) !== String(userId)) return null;
        return saved;
    } catch { return null; }
};

// Called after a breakdown succeeds: drops the draft if that was its sentence.
export const clearWaitingSentenceIf = (text) => {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (saved?.text && saved.text === String(text || '').trim()) localStorage.removeItem(KEY);
    } catch {}
};

// The analyzer link: ?lang picks the language, ?text fills the box (it never
// runs by itself, so a slow plan activation or a failed try loses nothing).
export const waitingSentenceHref = (saved) => {
    const params = new URLSearchParams();
    if (saved.language) params.set('lang', saved.language);
    params.set('text', saved.text);
    return `/analyze?${params.toString()}`;
};
