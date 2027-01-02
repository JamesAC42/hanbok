// Split test (Jan 2027): a box for the learner's next sentence under a finished
// breakdown. Of 160 new accounts that broke something down on day one (45 days to
// Jan 1), those with a sentence of their own came back in their first week 25% of
// the time, those who only ran our examples 12%. The page had no way to start
// the next sentence (on phones it sits behind the menu). Each new account gets
// nextLine 'on' or 'off' at creation, drawn apart from the other splits and kept
// on the user so both halves can be compared (snapshot onboarding.byNextLine).
// NEXT_LINE_TEST=true turns the split on, 'all' (staging) gives every new account
// the box; accounts made while it is off get no field (= no box).
const nextLineFields = (env = process.env, rand = Math.random) => {
    if (env.NEXT_LINE_TEST === 'all') return { nextLine: 'on' };
    return env.NEXT_LINE_TEST === 'true' ? { nextLine: rand() < 0.5 ? 'on' : 'off' } : {};
};

module.exports = { nextLineFields };
