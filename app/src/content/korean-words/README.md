# Korean word list pages

`lists.json` holds one entry per page at `/korean-words/<slug>` (hub: `/korean-words`).
These target list-style searches ("korean swear words", "days of the week in korean",
"colors in korean") that a single /phrases or /how-to-say page can't answer.
Add a page by appending an entry; the page, the hub tile and the sitemap entry follow.
Review every Korean sentence by hand before shipping.

```json
{
  "slug": "swear-words",                 // URL
  "topic": "Korean swear words",         // short name for tiles and breadcrumbs
  "h1": "Korean swear words, curses and insults",
  "seo": { "title": "...", "description": "..." },   // title under ~60 characters
  "answer": { "ko": "씨발", "roman": "ssibal", "en": "..." },  // the headline word(s)
  "intro": "...",                        // 2-3 sentences; the first answers the search
  "sections": [{
    "title": "The strongest ones", "note": "optional one line",
    "words": [{ "ko": "...", "roman": "...", "en": "...", "note": "optional",
                "phrase": "a /phrases slug (optional)", "saying": "a /how-to-say slug (optional)" }]
  }],
  "examples": [{ "context": "...", "en": "...", "chips": [[{ "t": "...", "g": "..." }]] }],
  "tips": ["...", "..."],
  "related": ["days-of-the-week"],       // other slugs in this file
  "sayings": ["today"],                  // /how-to-say slugs to link at the bottom
  "faq": [{ "q": "...", "a": "..." }]
}
```

Chips follow the same rules as the phrase pages (see ../phrases/README.md).
