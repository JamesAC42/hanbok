// Split test (Dec 2026): the Plus trial sheet right after sign-up, for a random
// half of new accounts. It went off on Dec 21 (0 taps in ~30 views after 2
// trials from its first 3), and card trials went from 4 per 74 sign-ups
// (Dec 14-22) to 0 per 56 (Dec 23-27). Each new account gets signupSheet 'on'
// or 'off' at creation, kept on the user so trials and week-1 return can be read
// per half (snapshot onboarding.bySheet). SIGNUP_SHEET_TEST=true in the flags
// turns the split on; accounts made while it is off get no field (= no sheet).
const signupSheetFields = (env = process.env, rand = Math.random) => (
    env.SIGNUP_SHEET_TEST === 'true' ? { signupSheet: rand() < 0.5 ? 'on' : 'off' } : {}
);

module.exports = { signupSheetFields };
