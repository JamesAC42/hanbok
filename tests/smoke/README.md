# Sign-up smoke test

Checks that a signed-out visitor can sign up on the pages people land on, in
the browsers they land in. Runs in GitHub Actions
(`.github/workflows/signup-smoke.yml`), because only Actions can reach the site
from the cloud:

- after every **staging** deploy (Deploy to staging) and every **production**
  deploy (Deploy (Docker)),
- **hourly** against production,
- by hand: Actions → Sign-up smoke test → Run workflow (pick the site),
- on pull requests that change the test (against staging, no issue).

## What it checks

Pages: a phrase page, a how-to-say page, a lyric page, a `/sentence/<id>`
breakdown, the Meta ad links (`/phrases/yeobo?ex=drama`,
`/korean-sentence-analyzer?ex=slang`, both with paid UTMs), the analyzer and
the sign-up page.

Browsers (`lib/profiles.mjs`): desktop Chrome, Android Chrome, and Instagram
and Facebook's in-app browsers on Android and iPhone (iPhone runs WebKit).

On every page:

- the sign-up card (or wall) shows, with an email option; in-app browsers get
  the big "Sign up with email" button,
- Google's sign-up button renders, except in iPhone in-app browsers, where
  Google refuses to sign anyone in, so it must not show at all,
- One Tap is requested (the `onetap_prompt` event from `GoogleOneTap.jsx`,
  with the right page kind: content, ad or other), except in iPhone in-app
  browsers, where nothing may ask.

After a try (ad landing demo, analyzer): the breakdown with its Keep card, or
the sign-up wall. On production the breakdown request is answered with the
"used your free tries" reply, so no real breakdown runs and the wall is what's
checked. On staging it runs for real.

Staging only: email sign-up end to end (phrase page deck card → form → back on
the page signed in, words saved; and the email-only Keep card under a
breakdown). Accounts are `signup-smoke+…@example.com`, named "Signup Smoke",
with `utm_source=signup-smoke`. The server never mails reserved domains like
example.com (`server/utils/emailService.js`).

Production gets read-only checks: no accounts, no real breakdowns. Umami,
Meta and Reddit scripts are blocked, so test visits don't show in analytics.

The app marks sign-up controls with `data-signup-card="deck|cta|keep|phrase-keep|wall|line"`
and `data-signup="google|email|email-inapp|email-box"`. Keep those when
changing sign-up UI, or update the checks.

## When it fails

A check counts as failed after three tries in a row. The workflow then opens a
GitHub issue labelled `signup-smoke` and `production` (assigned to James) or
`staging`, with a table of what failed where. It comments when what fails
changes (or once a day), and closes the issue once a run passes. Screenshots
and traces are in the run's `signup-smoke-results` artifact (open
`results/html/index.html`).

## Running it yourself

```sh
cd tests/smoke
npm install
npx playwright install chromium webkit
SMOKE_TARGET=staging npx playwright test      # or production (default)
SMOKE_BASE_URL=http://localhost:3059 npx playwright test -g "phrase page"
node report.mjs                               # table from the last run
```

Optional: `SMOKE_SENTENCE_ID` (a public breakdown id) and `SMOKE_LYRIC_PATH`
pick the breakdown and lyric page (repository variables of the same names in
Actions); otherwise the test finds one. `SMOKE_IPHONE_ENGINE=chromium` runs the
iPhone browsers without WebKit.
