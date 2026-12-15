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

const forgetTry = () => {
    try { localStorage.removeItem(KEY); } catch {}
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One claim request. 'retry' on a network error, a busy answer (409: another
// tab is saving it) or a server error; the saved question stays in that case.
const postClaim = async (tryId) => {
    try {
        const res = await fetch('/api/tutor/try/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ tryId }),
        });
        if (res.ok) {
            const data = await res.json();
            return { done: true, conversationId: Number.isInteger(data.conversationId) ? data.conversationId : null };
        }
        return { done: false, retry: res.status === 409 || res.status === 429 || res.status >= 500 };
    } catch {
        return { done: false, retry: true };
    }
};

// Turns the saved question into a chat in this account. The server makes the
// chat once however often it is asked, so a failed attempt is simply tried
// again: a few times now, and otherwise on the next visit to /tutor (the
// question stays saved in this browser until a claim gets an answer).
// Resolves with the conversation id, or null.
export const claimTutorTry = async ({ attempts = 3, delays = [1000, 3000] } = {}) => {
    const tryId = readTry();
    if (!tryId) return null;
    for (let i = 0; i < attempts; i += 1) {
        const result = await postClaim(tryId);
        if (result.done) {
            forgetTry();
            return result.conversationId;
        }
        if (!result.retry || i === attempts - 1) break;
        await wait(delays[Math.min(i, delays.length - 1)]);
    }
    return null;
};
