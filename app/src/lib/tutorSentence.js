// Hands a sentence to /tutor without putting `?sentenceId=` in the URL.
// Google was indexing those query URLs. The id lives in sessionStorage for
// the click, then in module memory for this page load (so React Strict Mode's
// remount can still read it), and is cleared so a later bare /tutor visit
// does not reopen the same sentence. A `?sentenceId=` on the URL still wins
// when someone opens an old link directly.

export const TUTOR_SENTENCE_KEY = 'hanbok_tutor_sentence';

// undefined: not read yet. null: read and empty, or forgotten on purpose.
let memo = undefined;
let generation = 0;
let releaseTimer = null;

const defaultStore = () => {
    try {
        if (typeof sessionStorage === 'undefined') return null;
        return sessionStorage;
    } catch {
        return null;
    }
};

const storeOf = (store) => (store === undefined ? defaultStore() : store);

const urlSentenceId = (search) => {
    const raw = String(search ?? '');
    const query = raw.startsWith('?') ? raw.slice(1) : raw;
    const id = new URLSearchParams(query).get('sentenceId');
    const trimmed = id && id.trim();
    return trimmed || null;
};

export const rememberTutorSentence = (sentenceId, store) => {
    if (sentenceId == null) return;
    const id = String(sentenceId).trim();
    if (!id) return;
    try { storeOf(store)?.setItem(TUTOR_SENTENCE_KEY, id); } catch { /* private mode */ }
    // A new click must beat a memo left over from the previous visit.
    generation += 1;
    memo = undefined;
};

const readAndClear = (store) => {
    try {
        const id = store?.getItem(TUTOR_SENTENCE_KEY) ?? null;
        store?.removeItem(TUTOR_SENTENCE_KEY);
        const trimmed = id && String(id).trim();
        return trimmed || null;
    } catch {
        return null;
    }
};

// URL wins. The stash is removed either way so it cannot apply later.
export const peekTutorSentence = (search = '', store) => {
    const session = storeOf(store);
    const fromUrl = urlSentenceId(search);
    if (fromUrl) {
        try { session?.removeItem(TUTOR_SENTENCE_KEY); } catch { /* ignore */ }
        memo = null;
        return fromUrl;
    }
    if (memo !== undefined) return memo;
    memo = readAndClear(session);
    return memo;
};

export const forgetTutorSentence = (store) => {
    if (releaseTimer) {
        clearTimeout(releaseTimer);
        releaseTimer = null;
    }
    generation += 1;
    memo = null;
    try { storeOf(store)?.removeItem(TUTOR_SENTENCE_KEY); } catch { /* ignore */ }
};

// Strict Mode unmounts and remounts in the same turn. hold() cancels the
// forget that release() scheduled, so the remount still sees the id.
export const holdTutorSentence = () => {
    if (releaseTimer) {
        clearTimeout(releaseTimer);
        releaseTimer = null;
    }
};

export const releaseTutorSentence = () => {
    const gen = generation;
    if (releaseTimer) clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => {
        releaseTimer = null;
        if (gen === generation) memo = null;
    }, 0);
};

export const resetTutorSentenceState = () => {
    if (releaseTimer) {
        clearTimeout(releaseTimer);
        releaseTimer = null;
    }
    generation = 0;
    memo = undefined;
};
