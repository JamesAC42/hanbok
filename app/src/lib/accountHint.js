// Remembers on this device whether the last session here was a paid or a free
// account. /tutor serves the signed-out sales page in its HTML (for search and
// for visitors), and a paid account would see it flash before its session
// loads. TUTOR_HINT_SCRIPT runs before that HTML paints and hides the page
// for people who will get the chat app instead (app/tutor/layout.jsx); the
// page takes the class off once the session is known (app/tutor/page.jsx).

export const ACCOUNT_HINT_KEY = 'hanbok_account_hint';
export const TUTOR_APP_CLASS = 'hb-tutor-app';

// 'paid' | 'free' | null, from a session user (null when signed out).
export const accountHint = (user) => {
    if (!user?.userId) return null;
    return (user.tier || 0) > 0 ? 'paid' : 'free';
};

export const saveAccountHint = (user) => {
    try {
        const hint = accountHint(user);
        if (hint) localStorage.setItem(ACCOUNT_HINT_KEY, hint);
        else localStorage.removeItem(ACCOUNT_HINT_KEY);
    } catch { /* private mode */ }
};

// Free accounts get the sales page too, unless they came to open a chat: a
// conversation or sentence in the URL, a sentence handed over from a
// breakdown (lib/tutorSentence), a free question to claim (lib/tutorTry), or
// ?view=chats.
// Kept as a real function (not a string) so it is parsed and checked like the
// rest of the code; inlined with toString().
function hideSalesPageForApp(hintKey, appClass) {
    try {
        var hint = localStorage.getItem(hintKey);
        if (!hint) return;
        var app = hint === 'paid'
            || /[?&](conversation|sentenceId)=|[?&]view=chats/.test(location.search)
            || !!sessionStorage.getItem('hanbok_tutor_sentence')
            || !!localStorage.getItem('hanbok_tutor_try');
        if (app) document.documentElement.classList.add(appClass);
    } catch (e) { /* storage blocked: show the page */ }
}

export const TUTOR_HINT_SCRIPT = `(${hideSalesPageForApp.toString()})(${JSON.stringify(ACCOUNT_HINT_KEY)},${JSON.stringify(TUTOR_APP_CLASS)})`;
