// The learner's listening speed, shared by the breakdown player and flashcard
// review. Turning Slow on once keeps it on (Dec 2026: a beginner asked for
// slower sentence audio; the breakdown's Slow button existed but went back to
// normal on every new breakdown, and flashcards had no slow speed at all).
const KEY = 'hanbok_audio_slow';

// Flashcards slow the normal clip down; the breakdown has its own slow clips
export const SLOW_RATE = 0.75;

export const prefersSlow = () => {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

export const setPrefersSlow = (on) => {
    try {
        if (on) localStorage.setItem(KEY, '1');
        else localStorage.removeItem(KEY);
    } catch { /* private mode: the choice lasts for this page only */ }
};

// Applies the speed to an <audio> element. Both rates are set because loading
// a new src resets playbackRate to defaultPlaybackRate.
export const applySpeed = (audio, slow) => {
    if (!audio) return;
    const rate = slow ? SLOW_RATE : 1;
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
};
