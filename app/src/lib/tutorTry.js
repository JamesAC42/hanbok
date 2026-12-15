// The free question a signed-out visitor asked Horang on /tutor. Its id is kept
// in this browser for a day, so that after sign-up the Tutor page can turn it
// into the account's first conversation (POST /api/tutor/try/claim).
const KEY = 'hanbok_tutor_try';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export const rememberTutorTry = (tryId) => {
    if (!tryId) return;
    try { localStorage.setItem(KEY, JSON.stringify({ tryId, at: Date.now() })); } catch {}
};

const readTry = () => {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (!saved?.tryId || Date.now() - saved.at > MAX_AGE_MS) return null;
        return saved.tryId;
    } catch {
        return null;
    }
};

export const hasTutorTry = () => !!readTry();

// Claims the saved question once. Resolves with the new conversation id, or null.
export const claimTutorTry = async () => {
    const tryId = readTry();
    if (!tryId) return null;
    try { localStorage.removeItem(KEY); } catch {}
    try {
        const res = await fetch('/api/tutor/try/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ tryId }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        return Number.isInteger(data.conversationId) ? data.conversationId : null;
    } catch {
        return null;
    }
};
