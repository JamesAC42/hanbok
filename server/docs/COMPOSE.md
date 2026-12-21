# Write it (composition practice)

The learner sees a sentence in their own language, types it or says it in the
language they study, and gets it graded. Page: `/compose`. Server:
`controllers/compose.js` and `compose/`.

## Pipeline

1. **Sentence sets** (`compose/prompts.js`, `POST /api/compose/set`), 8 at a time:
   - `level`: written by `COMPOSE_PROMPT_MODEL` (default `gemini-3.5-flash`, which starts streaming in about 1.5 s where 3.8 took about 9 s; falls back to the grader model) for the chosen level, using the learner's saved words and grammar and their most common recent mistake types (`weakSpots`, from `compose_attempts`).
   - `grammar`: one sentence per saved grammar point (`saved_grammar`).
   - `mine`: sentences the learner analyzed (`sentences`), shown as the translation; the original is the reference. No model call.
   Each prompt keeps 2-3 reference answers server side (`compose_prompts`, TTL 30 days); the page never sees them before answering.
   - **Streaming:** `POST /api/compose/set` answers with NDJSON (`{type:"start"}`, one `{type:"prompt"}` per sentence as Gemini writes it, then `done` or `error`). The page shows sentence 1 as soon as it arrives (about 2 s cold) and the rest fill in while the learner answers.
   - **Prefetch:** after a set starts (and when the setup page settles on a level/source, `POST /api/compose/prefetch`), the next set is built in the background with status `ready` (max 4 per user, not for `mine`). Start claims the oldest matching ready set, so it opens instantly.
   - **Resume:** a set stays `active` until finished (`POST /api/compose/sets/:setId/finish`) or a new one starts. `GET /api/compose/active` feeds the "Set in progress" card; closing a set no longer loses it.
   - **Review:** `GET /api/compose/sets` lists past sets with average, answered and mistakes; `GET /api/compose/sets/:setId` returns every sentence with its attempts, and `/compose/set/:setId` shows them with a "Break it down" link into the analyzer.
2. **Grading** (`compose/grade.js`, `POST /api/compose/grade`):
   - An answer that matches a reference after stripping spaces and punctuation is "perfect" with no model call.
   - Otherwise `COMPOSE_GRADE_MODEL` (default `gpt-5.5`, reasoning `COMPOSE_GRADE_EFFORT=low`) returns a strict-JSON verdict: score, meaning check, naturalness 1-5, every mistake copied verbatim from the answer with type, severity (error / style) and an explanation, a minimally corrected version, a native version (+ romanization), up to 2 alternatives, and what the learner got right. If it fails or times out, the same schema goes to `COMPOSE_FALLBACK_MODEL` (default `gemini-3.8-flash`).
   - The server pins each mistake to character offsets in the answer and numbers them in reading order, so the page can mark them in place.
   - In a test, gpt-4.1 missed 도서관을 갔어요 (particle); gpt-5.5 caught it plus the 돌려주다 / 반납하다 word choice. Typical grade: 5-9 s.
3. **Dictation** (`POST /api/compose/transcribe`): browser MediaRecorder clip (max 20 s) → `COMPOSE_TRANSCRIBE_MODEL` (default `gpt-4o-transcribe`) in the study language, told not to fix mistakes. The text lands in the answer box, editable, and the grader is told it was dictated (spacing and punctuation are ignored).
4. **Audio** (`POST /api/compose/audio`): ElevenLabs speech for the corrected, native or alternative version of an attempt the learner owns, cached in the audio bucket by a hash of the text (`audio/compose/<sha1>.mp3`).

## Limits (`compose/limits.js`)

Graded answers (exact matches included; "I don't know" is free): Free 5 per 7 days, Basic 100 per 30 days, Plus 1,000 per 30 days. Override with `COMPOSE_FREE_CHECKS`, `COMPOSE_BASIC_CHECKS`, `COMPOSE_PLUS_CHECKS`. At most `COMPOSE_SETS_PER_DAY` (40) sets a day per learner.

## Data

- `compose_sets`: one row per set started.
- `compose_prompts`: the sentences, references, focus and hints.
- `compose_attempts`: every graded answer with the full result, model, latency, input method and try number. Use it for admin stats and to tune the grader.
- `compose_events`: everything else people do around Compose (`lib/composeEvents.js` lists the types): page views, the research card and its mini quiz, setup choices, the buttons during a set, what they open afterwards, the limit card and upgrade clicks. The page sends them to `POST /api/compose/event` (`app/src/lib/composeEvents.js`, which also sends each one to Umami as `compose_<type>`); the server adds its own for reveals, dictation, audio, limit hits and failures.

## Admin

The Compose tab on `/admin` reads `GET /api/admin/stats/compose` (`controllers/admin/composeStats.js`, cached five minutes). It shows who practices, the funnel from opening the page to coming back, how far sets get sentence by sentence, scores and the kinds of mistakes, splits by level, source, plan, language and typing or dictating, use of the research card and every button, the limit and upgrade asks, grading and start times, failures, and the answers themselves to read. Compose answers also count toward "active" and feature use on the Learners tab. The daily metrics snapshot (`controllers/admin/snapshot.js`) carries a `compose` section for 7 and 30 days: people, sets, answers, use by plan, how much of the free allowance free accounts use, limit hits, upgrade clicks, and the plan limits in force.

## Where people find it

On its first day the only link was the sidebar item, and one person opened the page. The entry points now, each logging `promo_click` with `meta.where` (and `promo_view` where it is not always on screen):

- `sidebar` / `sidebar_new`: the sidebar item. The "New" tag there, on the link after a breakdown and on the home card ends on the date in `app/src/lib/composeNew.js`.
- `analysis`: a link in the next steps after every breakdown (`components/analysis/NextSteps.jsx`).
- `home_promo`: a card with the Compose painting on Home for signed-in people who have never answered a sentence (`tried` in `GET /api/compose`). While it shows, Speak drops to its small card. On phones it sits under the analyze box.
- `home_try`: the same Home card with a sentence to write on it, shown instead of `home_promo` when there is a starter sentence for the language (see below). `promo_click` here means an answer was sent. It also logs `try_focus` (first tap into the box) and `try_hint` ("Show me the words").
- `home_card`: the small Home card with this week's numbers once they have tried it.
- `announcement`: a one-time popup (`components/interstitials/ComposeInterstitial.jsx`) for signed-in people who have not opened Compose. It shares the popup budget in `lib/interstitials.js` and logs `announcement_view` and `announcement_dismiss`.

Links carry `?from=analysis|home|announcement`, which `page_view` records. The admin tab's "Where people find Compose" card and `compose.<period>.entry` / `arrivedFrom` in the daily snapshot show seen and pressed per place. The snapshot also carries `problems` (Start presses, sets that failed to write by reason, failed gradings), so a broken Start is visible without opening the admin tab.

## The sentence on the Home card

In its first week 25 people saw the `home_promo` card and nobody pressed it, so the card now asks for an answer instead of a visit.

- `compose/seeds.js` holds five hand-written beginner sentences each for Korean and Japanese (English source only), with their reference answers and word hints. `starterOfDay` picks one per day. Other languages keep the plain card until someone writes starters for them.
- `GET /api/compose` returns `starter` (`key`, `native`, `hints`, never the answers) for people who have not answered anything and still have graded answers left.
- The card keeps the answer in `sessionStorage.composeTry` and opens `/compose?from=home_try`. The page starts a set with `starter: <key>` and grades the answer as soon as the first sentence arrives, so the person lands on their result. The answer is dropped after 10 minutes or if the language changed.
- `POST /api/compose/set` with `starter` makes a normal beginner set whose first sentence is the starter (`compose_prompts.model` is `starter`, `compose_sets.starter` holds the key); the model writes the other seven. It counts against the allowance like any graded answer.
- An answer with no Korean or Japanese letters in it is not sent. The card says so and links to Compose, where the mic works without a keyboard.

### Where the card sits (Dec 9)

In its first week the card with a sentence was loaded on 21 people's Home and nobody tapped the answer box. It sat at the top of the side column, which is more than one screen down on a laptop and over two screens down on a phone, and `promo_view` was logged when the card loaded, not when it was seen.

- People who have at least one breakdown now get the card under the greeting, wide, with the answer box on the first screen (`where=home_try_top`, links carry `from=home_try_top`). "Not now" logs `try_hide` and moves it back to the side column for a week (`localStorage.composeTryHiddenAt`).
- Someone with no breakdowns yet keeps their first-breakdown card on the first screen, and the Compose card stays in the side column (`where=home_try`).
- `promo_view` for all three Home cards is logged once at least half the card is on screen. Numbers from before this change counted page loads and cannot be compared with later ones.
- `try_focus`, `try_hint` and `try_hide` carry `meta.where`.

### Today's sentence, for people who wrote before (Dec 14)

Moving the card up worked: 24 people saw it in five days and 5 sent an answer. But of 8 people who answered that week only 1 came back another day, and after a first answer the only way back on Home was the small card in the side column.

- `GET /api/compose` returns `next` for someone who has answered before, has graded answers left and has not answered in the last 16 hours. It is the next unanswered sentence of the set they left open (`promptId`, `setId`, `native`, `hints`, `number`, `size`), or else a starter they have not been given (`starterNotSeen` in `compose/seeds.js`), or null. Never the answers.
- Home shows it under the greeting as the same card (`where=home_daily`, "Not now" hides it for 16 hours via `localStorage.composeDailyHiddenAt`).
- An answer to a sentence from the open set rides in `sessionStorage.composeTry` with `promptId` and `setId`. The Compose page opens that set at that sentence and grades it (`continueWith`), logging `resume_click` with `where=home_daily`. If the set was closed or the sentence answered in the meantime, nothing is graded and the page opens as usual.

### The next sentence on a result (Dec 21)

In the week to Dec 21, 8 people wrote 14 answers and most stopped after their first grade (median 1), though Continue was on screen. The same thing happened to the Home card while it was only a button, so a result now shows the sentence that comes next on a row above Try again and Continue (`NextUp` in `app/src/app/compose/page.jsx`). While that sentence is still being written the row says so. The last sentence of a set has no row.

Continue now logs `next_click` (`meta.n` is the sentence they were on, `meta.where` is `result` or `revealed`). The daily snapshot carries `dropOff` (sets with at least N sentences done), `endings` and `nextClicks`, so the step from the first sentence to the second can be read without the admin tab.

## Saying an answer out loud

On Dec 3 and 4 the mic was started 16 times by at most three people and none of them sent an answer. Dictation itself works in Chrome (tested end to end with a fake microphone), so two things changed and three are now counted:

- Saying it again replaces the last dictation. It used to be added behind it, so a second try left the sentence in the box twice. Words typed before the mic was pressed are kept.
- Once the words are in the box the line by the mic says to press Check or say it again.
- `mic_text` (words came back, `meta.n` characters) and `mic_failed` (`meta.reason`: `empty` when nothing was heard, `error` when the request failed) are logged by the page, so they reach Umami as well. The server still logs `dictation` and `dictation_failed`.
- Every event the page sends carries `meta.device`: `touch` or `desktop`.
- The daily snapshot has `compose.<period>.problems.mic` (`starts`, `heard`, `empty`, `failed`, `blocked`).

Not tested: Safari on iPhone, which records `audio/mp4` instead of `audio/webm`. If `failed` is high against `starts`, look there first.

## Repeats

New sets are told the last 40 sentences the learner was given and drop any exact repeat (`recentNatives` in `compose/prompts.js`), so a learner with a few saved grammar points does not get the same sentence set after set.
