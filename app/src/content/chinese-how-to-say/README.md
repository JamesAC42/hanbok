# "How to say X in Chinese" pages

`entries.json` holds one entry per page at `/chinese/how-to-say/<slug>` (hub:
`/chinese/how-to-say`). Add a page by appending an entry; the page, the hub tile,
the sitemap entry and the /llms.txt line follow. Slugs match the Korean
`/how-to-say` and Japanese `/japanese/how-to-say` pages where the phrase is the
same, so the pages link to each other. Mandarin, Simplified characters.

Shape of an entry:

- `slug` (the English phrase, lowercase, hyphens), `english` (as people search it),
  `category` (a key of `CATEGORIES` in index.js)
- `answer`: { zh, pinyin (tone marks), en }: the one to learn if you learn one.
  `answer.zh` is also one of `ways`.
- `intro`: 2-3 sentences; the first gives the answer.
- `ways`: 3-6 × { zh, pinyin, register (casual | polite | formal | any | rude), note }.
- `examples`: 3 × { context, chips, pinyin, en }. Chips are [[{ t, g, p?, r? }]],
  `r` being the pinyin of a part with characters, shown above it. Joining every
  `t` gives the sentence (no spaces).
- `tips`: 2-3 short paragraphs; `related`: other slugs here; `faq`: [{ q, a }];
  optional `seo` { title, description }.

Review every Chinese sentence by hand before shipping.
