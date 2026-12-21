# Chinese word pages

`phrases.json` holds one entry per page at `/chinese/phrases/<slug>` (hub:
`/chinese/phrases`). Add a page by appending an entry; the page, the hub tile,
the sitemap entry and the /llms.txt line follow.

Shape of an entry:

- `slug` (the spelling people search: "jiayou", "ni-hao", "yyds"), `zh`
  (Simplified, as usually written: "加油"), `pinyin` (tone marks: "jiāyóu"),
  `roman` (toneless, as typed: "jiayou"), `aka` (other spellings people search),
  `meaning` (short gloss), `category` (a key of `CATEGORIES` in index.js),
  `register` (casual | polite | formal | any | rude)
- `intro`, `literal` (what the characters mean), `usage` (paragraphs)
- `forms`: [{ zh, en, note }]
- `examples`: 3 × { context, chips, pinyin, en }. Chips are the same as the
  Chinese how-to-say pages: [[{ t, g, p?, r? }]], `r` being the pinyin of a
  part with characters. Joining every `t` gives the sentence.
- `related`: other slugs here; `faq`: [{ q, a }]

Review every Chinese sentence by hand before shipping.
