// The sentence a signed-out visitor typed when the sign-up wall stopped them.
// The wall shows it, and once they have an account (Google right in the wall,
// or email via /login and back) the analyzer runs it for them. One hour, this
// tab only.
const KEY = 'hanbok_wall_sentence';
const MAX_AGE_MS = 60 * 60 * 1000;

export const saveWallSentence = (text, language) => {
    const clean = String(text || '').trim().slice(0, 1000);
    if (!clean) return;
    try { sessionStorage.setItem(KEY, JSON.stringify({ text: clean, language, at: Date.now() })); } catch {}
};

export const takeWallSentence = () => {
    try {
        const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
        sessionStorage.removeItem(KEY);
        if (!saved?.text || Date.now() - Number(saved.at || 0) > MAX_AGE_MS) return null;
        return saved;
    } catch { return null; }
};
