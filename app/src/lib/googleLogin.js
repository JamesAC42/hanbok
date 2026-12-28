// The Google sign-in request, with every outcome named. It used to swallow
// failures: the visitor saw nothing and we counted nothing, so a broken
// sign-in looked the same as a quiet day.
export const GOOGLE_FAILED = 'Google sign-in didn’t go through. Please try again, or use your email.';

// Resolves to { ok: true, data } or { ok: false, status, message }.
// status is the HTTP code, or 'network' when the request never got an answer.
export const requestGoogleLogin = async (credential, attribution, fetcher = fetch) => {
    let res;
    try {
        res = await fetcher('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: credential, attribution }),
        });
    } catch {
        return { ok: false, status: 'network', message: GOOGLE_FAILED };
    }
    const data = await res.json().catch(() => null);
    if (data?.success) return { ok: true, data };
    // 409: the address belongs to another Google account. The server says so in plain words.
    return { ok: false, status: res.status, message: (res.status === 409 && data?.message) || GOOGLE_FAILED };
};
