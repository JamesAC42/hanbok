// First-run plan: three questions after sign-up, then lines picked from the
// answers (server: utils/onboarding.js, data/starterLines.js). The flow,
// the save-a-word nudge and the "Day 1 done" sheet live in
// components/onboarding; this file holds their words, art and calls.

export const ONBOARDING_LANGS = ['ko', 'ja', 'zh'];
export const isOnboardingLang = (lang) => ONBOARDING_LANGS.includes(lang);

const LANG_NAME = { ko: 'Korean', ja: 'Japanese', zh: 'Chinese' };
export const langName = (lang) => LANG_NAME[lang] || 'Korean';

const ART = '/images/topics';

// What they want to understand. Order is the order on screen.
const REASONS = {
    ko: [
        { key: 'shows', label: 'K-dramas and shows', art: `${ART}/drama.webp` },
        { key: 'songs', label: 'K-pop songs', art: `${ART}/lyrics.webp` },
        { key: 'travel', label: 'A trip to Korea', art: `${ART}/travel.webp` },
        { key: 'love', label: 'Someone I love', art: `${ART}/love.webp` },
        { key: 'texting', label: 'Texting friends', art: `${ART}/wl-texting.webp` },
        { key: 'school', label: 'School or TOPIK', art: `${ART}/quiz.webp` },
    ],
    ja: [
        { key: 'shows', label: 'Anime and dramas', art: `${ART}/drama.webp` },
        { key: 'songs', label: 'J-pop and anime songs', art: `${ART}/lyrics.webp` },
        { key: 'travel', label: 'A trip to Japan', art: `${ART}/travel.webp` },
        { key: 'love', label: 'Someone I love', art: `${ART}/love.webp` },
        { key: 'texting', label: 'Texting friends', art: `${ART}/wl-texting.webp` },
        { key: 'school', label: 'School or the JLPT', art: `${ART}/quiz.webp` },
    ],
    zh: [
        { key: 'shows', label: 'C-dramas and shows', art: `${ART}/drama.webp` },
        { key: 'songs', label: 'Chinese songs', art: `${ART}/lyrics.webp` },
        { key: 'travel', label: 'A trip to China or Taiwan', art: `${ART}/travel.webp` },
        { key: 'love', label: 'Someone I love', art: `${ART}/love.webp` },
        { key: 'texting', label: 'Texting friends', art: `${ART}/wl-texting.webp` },
        { key: 'school', label: 'School or the HSK', art: `${ART}/quiz.webp` },
    ],
};
export const reasonsFor = (lang) => REASONS[lang] || REASONS.ko;

// "From K-dramas and K-pop" on the plan screen.
const SHORT = {
    ko: { shows: 'K-dramas', songs: 'K-pop', travel: 'travel', love: 'love', texting: 'texting', school: 'class' },
    ja: { shows: 'anime and dramas', songs: 'songs', travel: 'travel', love: 'love', texting: 'texting', school: 'class' },
    zh: { shows: 'C-dramas', songs: 'songs', travel: 'travel', love: 'love', texting: 'texting', school: 'class' },
};
export const reasonsPhrase = (lang, reasons = []) => {
    const words = reasons.map((r) => (SHORT[lang] || SHORT.ko)[r]).filter(Boolean);
    if (words.length === 0) return '';
    if (words.length === 1) return words[0];
    if (words.length === 2) return `${words[0]} and ${words[1]}`;
    return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
};

const SCRIPT = { ko: 'Hangul', ja: 'kana', zh: 'characters' };

export const levelsFor = (lang) => {
    const script = SCRIPT[lang] || SCRIPT.ko;
    return [
        { key: 'new', label: 'Just starting', detail: lang === 'zh' ? "I'm still learning pinyin and characters" : `I'm still learning to read ${script}`, art: `${ART}/lvl1.webp` },
        { key: 'reader', label: lang === 'zh' ? 'I know some characters' : `I can read ${script}`, detail: 'I know some words and phrases', art: `${ART}/lvl2.webp` },
        { key: 'basics', label: 'I know the basics', detail: 'I can make simple sentences', art: `${ART}/lvl3.webp` },
        { key: 'conversational', label: 'I can hold a conversation', detail: 'I want to fill in the gaps', art: `${ART}/lvl5.webp` },
    ];
};

export const LEVEL_HINT = {
    new: 'Just starting? Your first lines will be short ones.',
    reader: 'Your first lines will be short ones.',
    basics: "You'll get a mix of short and longer lines.",
    conversational: "You'll get longer, more natural lines.",
};

// For the plan screen: "picked for someone who can read Hangul."
export const levelPhrase = (lang, level) => {
    const script = SCRIPT[lang] || SCRIPT.ko;
    if (level === 'new') return 'picked for someone just starting';
    if (level === 'reader') return lang === 'zh' ? 'picked for someone who knows some characters' : `picked for someone who can read ${script}`;
    if (level === 'basics') return 'picked for someone who knows the basics';
    return 'picked for someone who can hold a conversation';
};

export const GOALS = [
    { value: 1, name: 'Casual', detail: '1 line a day, about 2 minutes' },
    { value: 3, name: 'Steady', detail: '3 lines a day, about 5 minutes' },
    { value: 5, name: 'Serious', detail: '5 lines a day, about 10 minutes' },
];

// ---- the last step: a line of their own ----

// Same as the analyzer's box
export const OWN_LINE_MAX = 200;

// A sentence of their own would go through: a paid plan, breakdowns bought
// earlier, or some left this week
export const canBreakDown = (user) => {
    if (!user) return false;
    if ((user.tier || 0) > 0 || (user.remainingSentenceAnalyses || 0) > 0) return true;
    return user.weekSentencesRemaining === undefined || user.weekSentencesRemaining > 0;
};

// The half that is asked for their own line (user.onboarding.ownLine 'on').
// Their own line uses a free breakdown and ours don't, so anyone with none left
// this week keeps the old last step instead of running into the limit.
export const showOwnLine = (user) => user?.onboarding?.ownLine === 'on' && canBreakDown(user);

const OWN_IDEAS = {
    shows: 'a line from a show',
    songs: 'a song lyric',
    travel: 'words on a sign or a menu',
    love: 'a message from someone you love',
    texting: 'a text from a friend',
    school: 'a sentence from class',
};
// "Try a line from a show, or a song lyric." from the first two things they picked.
export const ownLineIdeas = (lang, reasons = []) => {
    const ideas = reasonsFor(lang).filter((r) => reasons.includes(r.key)).map((r) => OWN_IDEAS[r.key]).filter(Boolean).slice(0, 2);
    if (ideas.length === 0) return 'Try a line you saw or heard.';
    return `Try ${ideas.join(', or ')}.`;
};

// ---- events between the pieces ----

export const OPEN_EVENT = 'hanbok:open-onboarding';
export const openOnboarding = (source) => {
    try { window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { source } })); } catch {}
};

// While the questions, the nudge or the Day 1 sheet are up, other corner
// cards (HeardFromPrompt) wait.
const BUSY_KEY = 'hanbok_onboarding_busy';
export const setOnboardingBusy = (busy) => {
    try {
        if (busy) sessionStorage.setItem(BUSY_KEY, String(Date.now()));
        else sessionStorage.removeItem(BUSY_KEY);
    } catch {}
};
export const onboardingBusy = () => {
    try {
        const at = Number(sessionStorage.getItem(BUSY_KEY));
        return at > 0 && Date.now() - at < 30 * 60 * 1000;
    } catch {
        return false;
    }
};

// Set when the plan's first breakdown starts, so the analyzer shows the
// save-a-word nudge once it's done.
export const FIRST_LINE_KEY = 'hanbok_onboarding_first_line';

export const dayOneKey = (userId) => `hanbok_day1_done:${userId}`;
export const autoOpenKey = (userId) => `hanbok_onboarding_auto:${userId}`;

// Set (to the time) when someone signs up from a breakdown. They get the trial
// sheet first (CardTrialOffer); OnboardingHost opens the plan once their
// breakdown is on screen and nothing else is open.
export const AFTER_SIGNUP_KEY = 'hanbok_plan_after_signup';
const AFTER_SIGNUP_EVENT = 'hanbok:plan-after-signup';
export const markAfterSignup = () => {
    try {
        sessionStorage.setItem(AFTER_SIGNUP_KEY, String(Date.now()));
        window.dispatchEvent(new CustomEvent(AFTER_SIGNUP_EVENT));
    } catch {}
};
export const readAfterSignup = () => {
    try { return Number(sessionStorage.getItem(AFTER_SIGNUP_KEY)) || 0; } catch { return 0; }
};
export const clearAfterSignup = () => {
    try { sessionStorage.removeItem(AFTER_SIGNUP_KEY); } catch {}
};
export const onAfterSignup = (fn) => {
    window.addEventListener(AFTER_SIGNUP_EVENT, fn);
    return () => window.removeEventListener(AFTER_SIGNUP_EVENT, fn);
};

// ---- calls ----

const post = async (url, body) => {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    return res.json();
};

const timeZone = () => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; }
};

// source: where the questions were opened (signup, after_signup, home_auto, home_card)
export const saveOnboarding = (answers, source) => post('/api/user/onboarding', { action: 'done', ...answers, source, timeZone: timeZone() });
export const skipOnboarding = (source) => post('/api/user/onboarding', { action: 'skip', source, timeZone: timeZone() });
export const setMorningEmail = (on) => post('/api/user/morning-email', { on });
export const fetchToday = async () => {
    const res = await fetch('/api/onboarding/today');
    return res.json();
};

// Puts a line in the analyzer and runs it there.
export const queueBreakdown = (text) => {
    try {
        localStorage.setItem('pendingAnalysis', text);
        localStorage.setItem('pendingAnalysisRun', '1');
    } catch { /* private mode: the analyzer just opens empty */ }
};
