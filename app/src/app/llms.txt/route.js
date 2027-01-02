import { FREE_WEEKLY } from '@/lib/freePlan';
import { PLAN_PRICES, formatPrice } from '@/lib/plans';
import { SITE_URL } from '@/lib/seo';
import { articles } from '@/content/learn';
import { phrases, phraseHref } from '@/content/phrases';
import { sayings, sayingHref } from '@/content/how-to-say';
import { wordLists, wordListHref } from '@/content/korean-words';
import { patterns, patternHref } from '@/content/grammar';
import { jaPatterns, jaPatternHref } from '@/content/japanese-grammar';
import { jaPhrases, jaPhraseHref } from '@/content/japanese-phrases';
import { jaSayings, jaSayingHref } from '@/content/japanese-how-to-say';
import { zhSayings, zhSayingHref } from '@/content/chinese-how-to-say';
import { zhPhrases, zhPhraseHref } from '@/content/chinese-phrases';
import { TOPIK_LEVELS, itemsAtLevel, topikLevelHref, hasLevelPage } from '@/content/topik';
import { STUDY_LEVELS, wordLevelHref, readingLevelHref } from '@/content/topik/levels';
import { jaWordLists, jaWordListHref } from '@/content/japanese-words';
import { competitors, compareHref, ONE_LINER } from '@/content/compare';

// /llms.txt (llmstxt.org): a plain-text map of the site for AI assistants and
// answer engines, so they can describe Hanbok and link to the right page.
export const dynamic = 'force-static';

const link = (title, path, note) => `- [${title}](${SITE_URL}${path})${note ? `: ${note}` : ''}`;

export function GET() {
    const lines = [
        '# Hanbok',
        '',
        `> ${ONE_LINER}`,
        '',
        'Paste any sentence, such as a K-pop lyric, a K-drama or anime line, or a text message, and Hanbok breaks it down word by word: each word with its dictionary form and romanization (furigana for Japanese), every particle and ending marked and explained, the grammar patterns named, a natural English translation and audio. Words and grammar you look up become flashcards and short reviews.',
        '',
        'Hanbok is different from a translator like Google Translate or Papago: instead of only returning an English sentence, it shows how the sentence is built so learners understand it. It is not a full course like Duolingo or Talk To Me In Korean; it is the tool you use on real sentences you want to understand.',
        '',
        '## Pricing',
        `- Free: ${FREE_WEEKLY} sentence breakdowns a week with a free account, and a free try without one. No card needed.`,
        `- Plus: ${formatPrice(PLAN_PRICES.plus.monthly)} a month or ${formatPrice(PLAN_PRICES.plus.yearly)} a year. Unlimited sentence breakdowns and everything else, plus text from photos, instant audio and 120 minutes a month of speaking practice.`,
        '- Lifetime Plus: $199 once.',
        '- Plus has a 7-day free trial. It needs a card, you pay $0 today, and canceling before day 7 means you pay nothing.',
        '- 30-day money-back guarantee on paid plans.',
        link('Pricing page', '/pricing'),
        '',
        '## Main tools',
        link('Korean sentence analyzer', '/korean-sentence-analyzer', 'paste a Korean sentence and get a word-by-word breakdown with grammar, translation and audio'),
        link('Japanese sentence analyzer', '/japanese-sentence-analyzer', 'paste a Japanese sentence and get a word-by-word breakdown with furigana, grammar, translation and audio'),
        link('Chinese sentence analyzer', '/chinese-sentence-analyzer', 'paste a Chinese sentence and get a word-by-word breakdown with pinyin, grammar, translation and audio'),
        link('Korean romanizer', '/korean-romanizer', 'type Korean and get it in English letters (Revised Romanization, sound changes applied), free with no sign-up'),
        link('Korean photo translator', '/korean-photo-translator', 'upload a photo or screenshot with Korean in it and get the text, a translation and a word-by-word breakdown'),
        link('Japanese manga translator', '/japanese-manga-translator', 'upload a manga page or anime screenshot and get the Japanese text with furigana, a translation and a word-by-word breakdown'),
        link('Analyzer (Korean, Japanese, Chinese)', '/analyze'),
        link('K-pop lyrics broken down line by line', '/lyrics', 'popular songs with every line analyzed, plus key words and grammar for each song'),
        link('Hangeul (Korean alphabet)', '/hangeul'),
        link('Pricing', '/pricing'),
        '',
        '## Comparisons',
        'Honest side-by-side comparisons with other tools learners use, with prices checked against each tool\'s own site.',
        link('Hanbok alternatives: every tool in one table', '/alternatives'),
        ...competitors.map((c) => link(`Hanbok vs ${c.name}`, compareHref(c), c.summary)),
        '',
        '## Learn guides',
        'Short beginner and intermediate guides where every example is interactive.',
        ...articles.map(({ meta }) => link(meta.title, `/learn/${meta.slug}`)),
        '',
        `## How to say it in Korean (${sayings.length} pages)`,
        'Each page gives the answer first, then the casual, polite and formal ways to say it, when to use each, and example sentences.',
        link('All "How to say it in Korean" pages', '/how-to-say'),
        ...sayings.map((s) => link(`How to say "${s.english}" in Korean: ${s.answer.ko} (${s.answer.roman})`, sayingHref(s))),
        '',
        `## Korean word lists (${wordLists.length} pages)`,
        'Topic lists with romanization, notes and examples: numbers, days, months, colors, family, animals, weather, texting slang and swear words.',
        link('All Korean word lists', '/korean-words'),
        ...wordLists.map((l) => link(`${l.topic}: ${l.answer.ko}`, wordListHref(l))),
        '',
        `## Korean grammar patterns (${patterns.length} pages)`,
        'Each page explains one ending or particle: what it means, how to attach it, when to use it, look-alikes and common mistakes.',
        link('All Korean grammar patterns', '/grammar'),
        ...patterns.map((g) => link(`${g.form}: ${g.meaning}`, patternHref(g))),
        '',
        `## Japanese grammar points, JLPT N5 to N3 (${jaPatterns.length} pages)`,
        'Each page explains one Japanese particle, verb form or grammar point: what it means, how to form it, when to use it, look-alikes, common mistakes and examples with furigana.',
        link('Japanese grammar list', '/japanese/grammar'),
        ...jaPatterns.map((g) => link(`${g.form} (${g.roman}, JLPT ${g.level}): ${g.meaning}`, jaPatternHref(g))),
        '',
        `## Japanese words explained (${jaPhrases.length} pages)`,
        'What common Japanese words, honorifics and anime expressions mean, with usage notes and examples with furigana.',
        link('All Japanese words', '/japanese/phrases'),
        ...jaPhrases.map((p) => link(`What does ${p.ja} (${p.roman}) mean? ${p.meaning}`, jaPhraseHref(p))),
        '',
        `## How to say it in Japanese (${jaSayings.length} pages)`,
        'Everyday things to say in Japanese, each with the casual, polite and formal versions and examples with furigana.',
        link('All "How to say it in Japanese" pages', '/japanese/how-to-say'),
        ...jaSayings.map((s) => link(`How to say "${s.english}" in Japanese: ${s.answer.ja} (${s.answer.roman})`, jaSayingHref(s))),
        '',
        `## How to say it in Chinese (${zhSayings.length} pages)`,
        'Everyday things to say in Mandarin Chinese, each with the casual and polite versions and examples with pinyin.',
        link('All "How to say it in Chinese" pages', '/chinese/how-to-say'),
        ...zhSayings.map((s) => link(`How to say "${s.english}" in Chinese: ${s.answer.zh} (${s.answer.pinyin})`, zhSayingHref(s))),
        '',
        '## TOPIK preparation',
        'Test dates, scores by level, vocabulary lists with a sentence for every word, and original reading practice for TOPIK I and II.',
        link('TOPIK 2027: test dates, levels and practice', '/topik'),
        ...STUDY_LEVELS.map((l) => link(`TOPIK level ${l.level} vocabulary with sentences (${l.exam})`, wordLevelHref(l.level))),
        ...STUDY_LEVELS.map((l) => link(`TOPIK level ${l.level} reading practice (${l.exam})`, readingLevelHref(l.level))),
        '',
        '## TOPIK grammar by level',
        'Korean grammar sorted by TOPIK level, from TOPIK I (levels 1-2) to TOPIK II (levels 3-6), each pattern with rules, look-alikes and examples.',
        link('TOPIK grammar list (all levels)', '/topik-grammar'),
        ...TOPIK_LEVELS.filter((l) => hasLevelPage(l.level)).map((l) => link(`TOPIK level ${l.level} grammar (${l.exam}, ${itemsAtLevel(l.level).length} patterns)`, topikLevelHref(l.level))),
        '',
        `## Chinese words explained (${zhPhrases.length} pages)`,
        'What common Chinese words, family terms, C-drama titles and internet slang mean, with usage notes and examples with pinyin.',
        link('All Chinese words', '/chinese/phrases'),
        ...zhPhrases.map((p) => link(`What does ${p.zh} (${p.pinyin}) mean? ${p.meaning}`, zhPhraseHref(p))),
        '',
        `## Japanese word lists (${jaWordLists.length} pages)`,
        'Japanese words by topic with readings and romaji: numbers, counters, dates, time, colors, family, honorifics, slang, and the hiragana and katakana charts.',
        link('All Japanese word lists', '/japanese-words'),
        ...jaWordLists.map((l) => link(l.topic, jaWordListHref(l))),
        '',
        `## Korean words and slang explained (${phrases.length} pages)`,
        'What common Korean words, slang and texting abbreviations mean, with usage notes and examples.',
        link('All Korean phrases', '/phrases'),
        ...phrases.map((p) => link(`What does ${p.ko} (${p.roman}) mean? ${p.meaning}`, phraseHref(p))),
        '',
    ];
    return new Response(lines.join('\n'), {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
}
