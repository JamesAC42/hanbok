// Sentences analyzed while signed out, remembered in this browser so they can
// join the account's history once the visitor signs in (POST /api/user/history/claim).
const KEY = 'hanbok_anon_sentences';
const MAX = 20;

const read = () => {
    try {
        const ids = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
    } catch {
        return [];
    }
};

export const rememberAnonSentence = (publicId) => {
    if (!publicId) return;
    try {
        const ids = [publicId, ...read().filter(id => id !== publicId)].slice(0, MAX);
        localStorage.setItem(KEY, JSON.stringify(ids));
    } catch {}
};

export const claimAnonSentences = async () => {
    const publicIds = read();
    if (publicIds.length === 0) return 0;
    try {
        const res = await fetch('/api/user/history/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ publicIds })
        });
        if (!res.ok) return 0;
        const data = await res.json();
        localStorage.removeItem(KEY);
        return data.claimed || 0;
    } catch {
        return 0;
    }
};

// One login URL for every public page. The return path lives in sessionStorage
// (rememberNext), not in the href, so Google never sees a unique /login?next= per page.
const NEXT_KEY = 'hanbok_login_next';
// Repeated reads in the same turn (React strict mode remounts the login page)
// must see the path we just cleared from storage.
let consumedNext;

const hasControl = (path) => /[\u0000-\u001F\u007F]/.test(path);

// Same-origin relative paths only: a single leading slash, never "//" or "\".
export const isSafeNextPath = (path) => {
    if (typeof path !== 'string' || path.length === 0 || path.length > 2000) return false;
    if (hasControl(path) || path.includes('\\')) return false;
    if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return false;
    try {
        const decoded = decodeURIComponent(path);
        if (decoded !== path) {
            if (hasControl(decoded) || decoded.includes('\\')) return false;
            if (!decoded.startsWith('/') || decoded.startsWith('//') || decoded.startsWith('/\\')) return false;
        }
        return true;
    } catch {
        return false;
    }
};

export const loginHref = (signup = true) => (signup ? '/login?signup' : '/login');

// Stash where to return after login. Defaults to the current page.
// An explicit path is used as given (speak and compose pass their own).
export const rememberNext = (path) => {
    if (typeof window === 'undefined') return;
    consumedNext = undefined;
    const value = typeof path === 'string'
        ? path
        : `${window.location.pathname}${window.location.search || ''}`;
    if (!isSafeNextPath(value)) return;
    try {
        window.sessionStorage.setItem(NEXT_KEY, value);
    } catch { /* private mode */ }
};

// Read the stashed path and clear it. Unsafe values are dropped.
// A second call in the same turn returns the same path; the in-memory copy
// is released after that so a later visit does not reuse it.
export const consumeNext = () => {
    if (typeof window === 'undefined') return null;
    if (consumedNext !== undefined) return consumedNext;
    try {
        const raw = window.sessionStorage.getItem(NEXT_KEY);
        window.sessionStorage.removeItem(NEXT_KEY);
        consumedNext = isSafeNextPath(raw) ? raw : null;
    } catch {
        consumedNext = null;
    }
    queueMicrotask(() => { consumedNext = undefined; });
    return consumedNext;
};

// Explicit ?next= (old emails and external links) wins. Otherwise sessionStorage.
// Returns null when neither is a safe path; the login page falls back to /home.
export const loginReturnPath = (search = '') => {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const next = params.get('next');
    if (isSafeNextPath(next)) {
        consumeNext();
        return next;
    }
    return consumeNext();
};
