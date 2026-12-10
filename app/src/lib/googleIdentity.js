// Loads https://accounts.google.com/gsi/client once, from a component that
// actually renders Google Sign-In. The root layout must not load it: that
// script was on every content URL and ran during hydration, on pages whose
// mobile LCP is already over 2.5s.
const SRC = 'https://accounts.google.com/gsi/client';

export function ensureGoogleIdentity() {
    if (typeof window === 'undefined') return Promise.resolve(false);
    if (window.google?.accounts?.id) return Promise.resolve(true);

    return new Promise((resolve) => {
        let script = document.querySelector(`script[src="${SRC}"]`);
        const finish = () => resolve(!!window.google?.accounts?.id);
        if (!script) {
            script = document.createElement('script');
            script.src = SRC;
            script.async = true;
            document.head.appendChild(script);
        }
        script.addEventListener('load', finish, { once: true });
        script.addEventListener('error', () => resolve(false), { once: true });
    });
}
