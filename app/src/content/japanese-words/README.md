# Japanese word list pages

`lists.json` holds one entry per page at `/japanese-words/<slug>` (hub: `/japanese-words`).
These target list-style searches ("japanese numbers", "days of the week in japanese",
"hiragana chart") that a single word or how-to-say page can't answer. Add a page by
appending an entry; the page, the hub tile, the sitemap entry and the /llms.txt line follow.
Review every Japanese sentence by hand before shipping.

Same shape as ../korean-words/README.md, with Japanese fields:

- `answer`: { ja, kana?, roman, en }: the headline word(s)
- words: { ja, kana (reading; katakana for katakana words, never kanji), roman, en, note?,
  phrase? (a /japanese/phrases slug), saying? (a /japanese/how-to-say slug) }
- `examples`: 3 × { context, chips, romaji, en }, chips as on the Japanese word pages
  ([[{ t, g, p?, base?, r? }]], `r` = hiragana reading of a part with kanji)
- `sayings`: /japanese/how-to-say slugs to link at the bottom
