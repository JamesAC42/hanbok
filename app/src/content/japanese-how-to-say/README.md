# "How to say X in Japanese" pages

`entries.json` holds one entry per page at `/japanese/how-to-say/<slug>` (hub:
`/japanese/how-to-say`). Add a page by appending an entry; the page, the hub tile,
the sitemap entry and the /llms.txt line follow. Slugs match the Korean
`/how-to-say` pages where the phrase is the same, so the two can link to each other.

Shape of an entry:

- `slug` (the English phrase, lowercase, hyphens), `english` (as people search it),
  `category` (a key of `CATEGORIES` in index.js)
- `answer`: { ja (as usually written), kana (reading, no kanji), roman, en }: the one
  to learn if you learn one. `answer.ja` is also one of `ways`.
- `intro`: 2-3 sentences; the first gives the answer.
- `ways`: 3-6 × { ja, kana, roman, register (casual | polite | formal | any | rude),
  note, phrase? }. `phrase` is a `/japanese/phrases` slug when that way has its own page.
- `examples`: 3 × { context, chips, romaji, en }. Chips are the same as the Japanese
  word and grammar pages: [[{ t, g, p?, base?, r? }]], `r` being the hiragana reading
  of a part with kanji. Joining every `t` gives the sentence.
- `tips`: 2-3 short paragraphs; `related`: other slugs here; `faq`: [{ q, a }]

Review every Japanese sentence by hand before shipping.
