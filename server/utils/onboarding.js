// First-run plan (app/src/components/onboarding): new accounts answer three
// quick questions (what they want to understand, how much they know, how many
// lines a day), then get that many lines a day from data/starterLines.js.
// The lines for each day are fixed by the answers and the day, so the plan
// screen, Home and the morning email all show the same ones. Breaking down a
// line from your own list is free, like the sentence of the day.
//
// Stored on the user doc as `onboarding`:
//   { state: 'done'|'skipped', at, lang, reasons[], level, goal, morningEmail,
//     source, ownLine: 'on'|'off' (only while OWN_LINE_TEST is on) }

const STARTER_LINES = require('../data/starterLines');
const { isValidTimeZone } = require('../lib/progressSeries');

const DAY_MS = 24 * 60 * 60 * 1000;
const LANGS = Object.keys(STARTER_LINES); // ko, ja, zh
const REASONS = ['shows', 'songs', 'travel', 'love', 'texting', 'school'];
const LEVELS = ['new', 'reader', 'basics', 'conversational'];
const GOALS = [1, 3, 5];
// Accounts older than this never see the questions (they already found their way).
const NEW_ACCOUNT_DAYS = 14;

// new and reader: short lines only. basics: everything. conversational: longer first.
const levelFilter = (level) => {
    if (level === 'new' || level === 'reader') return (line) => line.level === 1;
    if (level === 'conversational') return (line) => line.level === 2;
    return () => true;
};

// The learner's lines in order: one from each chosen reason in turn.
const poolFor = ({ lang, reasons, level } = {}) => {
    const byReason = STARTER_LINES[lang];
    if (!byReason) return [];
    const keep = levelFilter(level);
    const lists = (Array.isArray(reasons) && reasons.length ? reasons : ['shows'])
        .filter((r) => byReason[r])
        .map((r) => byReason[r].filter(keep).map((line) => ({ ...line, reason: r })));
    const longest = Math.max(0, ...lists.map((l) => l.length));
    const pool = [];
    for (let i = 0; i < longest; i++) {
        for (const list of lists) if (list[i]) pool.push(list[i]);
    }
    return pool;
};

// YYYY-MM-DD in the learner's zone (UTC when unknown).
const localDay = (date, timeZone) => {
    const zone = isValidTimeZone(timeZone) ? timeZone : 'UTC';
    return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(new Date(date));
};
const dayNumber = (ymd) => Math.round(Date.parse(`${ymd}T00:00:00Z`) / DAY_MS);

// Day 0 is the day they finished the questions.
const planDay = (user, now = new Date()) => {
    const start = user?.onboarding?.at;
    if (!start) return 0;
    return Math.max(0, dayNumber(localDay(now, user.timeZone)) - dayNumber(localDay(start, user.timeZone)));
};

// Today's lines (as many as their daily goal) for a learner who finished the
// questions, or null. Day 0 starts at the top of their list.
const linesFor = (user, now = new Date()) => {
    const plan = user?.onboarding;
    if (!plan || plan.state !== 'done') return null;
    const pool = poolFor(plan);
    if (pool.length === 0) return null;
    const day = planDay(user, now);
    const goal = GOALS.includes(plan.goal) ? plan.goal : 1;
    const lines = [];
    for (let i = 0; i < Math.min(goal, pool.length); i++) {
        const line = pool[(day * goal + i) % pool.length];
        lines.push({ text: line.text, en: line.en, lang: plan.lang, reason: line.reason });
    }
    return { day, lines };
};

// The first of today's lines (the one the plan screen and emails lead with).
const lineFor = (user, now = new Date()) => {
    const today = linesFor(user, now);
    return today ? { ...today.lines[0], day: today.day } : null;
};

const normalize = (text) => String(text || '').trim().replace(/\s+/g, ' ');

// A line from this learner's own list: breaking it down doesn't use a free analysis.
const isStarterLine = (user, text, lang) => {
    const plan = user?.onboarding;
    if (!plan || plan.state !== 'done' || plan.lang !== lang) return false;
    const wanted = normalize(text);
    if (!wanted) return false;
    return poolFor(plan).some((line) => normalize(line.text) === wanted);
};

// Checks the answers from the client. Returns { answers } or { error }.
// Where the questions were opened: right after sign-up, after the breakdown
// someone signed up from, on its own on Home, or from the Home card.
const SOURCES = ['signup', 'after_signup', 'home_auto', 'home_card'];
const validSource = (value) => (SOURCES.includes(value) ? value : null);

const validateAnswers = (body = {}) => {
    const lang = String(body.lang || '');
    if (!LANGS.includes(lang)) return { error: 'Unknown language' };
    const reasons = Array.isArray(body.reasons) ? [...new Set(body.reasons.filter((r) => REASONS.includes(r)))] : [];
    if (reasons.length === 0) return { error: 'Pick at least one' };
    if (!LEVELS.includes(body.level)) return { error: 'Unknown level' };
    const goal = Number(body.goal);
    if (!GOALS.includes(goal)) return { error: 'Unknown goal' };
    const source = validSource(body.source);
    return {
        answers: {
            lang, reasons, level: body.level, goal, morningEmail: body.morningEmail === true,
            ...(source ? { source } : {}),
        },
    };
};

// Split test (Dec 2026): the plan used to end by handing people one of our lines,
// and nearly everyone ran it. Over 45 days, accounts whose sign-up day included a
// sentence of their own came back in week 1 twice as often as those who only ran
// ours (19 of 94 against 8 of 89). The 'on' half is asked for their own line
// first, with ours as the second choice. Drawn once, when a plan is first made,
// and kept with it so both halves can be compared (snapshot onboarding.byOwnLine).
// OWN_LINE_TEST=true in the flags turns it on; plans made while it is off get no
// field and end the old way. 'all' puts every plan in the 'on' half (staging, so
// anyone trying it sees it).
const ownLineFields = (env = process.env, rand = Math.random) => {
    if (env.OWN_LINE_TEST === 'all') return { ownLine: 'on' };
    return env.OWN_LINE_TEST === 'true' ? { ownLine: rand() < 0.5 ? 'on' : 'off' } : {};
};

const isNewAccount = (user, now = new Date()) =>
    !!user?.dateCreated && now.getTime() - new Date(user.dateCreated).getTime() < NEW_ACCOUNT_DAYS * DAY_MS;

// The morning email can be offered (services/morningEmails.js sends it).
const morningEmailOffered = (env = process.env) =>
    env.MORNING_EMAILS_ENABLED === 'true' && env.EMAIL_ENABLED === 'true';

// What the client needs (sent with the session). `ask` = show the questions.
const onboardingStatus = (user, now = new Date(), env = process.env) => {
    const plan = user?.onboarding;
    const emailOffer = morningEmailOffered(env);
    if (plan?.state === 'done') {
        return {
            ask: false, state: 'done', lang: plan.lang, reasons: plan.reasons, level: plan.level,
            goal: plan.goal, morningEmail: !!plan.morningEmail, emailOffer,
            ...(plan.ownLine ? { ownLine: plan.ownLine } : {}),
        };
    }
    if (plan?.state === 'skipped') return { ask: false, state: 'skipped', emailOffer };
    return { ask: isNewAccount(user, now), state: null, emailOffer };
};

module.exports = {
    LANGS,
    SOURCES,
    validSource,
    REASONS,
    LEVELS,
    GOALS,
    NEW_ACCOUNT_DAYS,
    poolFor,
    localDay,
    planDay,
    linesFor,
    lineFor,
    isStarterLine,
    validateAnswers,
    ownLineFields,
    isNewAccount,
    morningEmailOffered,
    onboardingStatus,
};
