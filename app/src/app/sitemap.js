import { artistHubSitemapEntries } from '@/lib/artistHubs';
import { escapeSitemapText, lyricUploadDate, sitemapVideoEntry } from '@/lib/lyricVideo';
import { SITE_URL } from '@/lib/seo';
import { fetchSitemapSongs } from '@/lib/sitemapSongs';
import { articles } from '@/content/learn';
import { phrases, phraseHref } from '@/content/phrases';
import { sayings, sayingHref } from '@/content/how-to-say';
import { wordLists, wordListHref } from '@/content/korean-words';
import { patterns, patternHref } from '@/content/grammar';
import { jaPatterns, jaPatternHref } from '@/content/japanese-grammar';
import { jaPhrases, jaPhraseHref } from '@/content/japanese-phrases';
import { jaSayings, jaSayingHref } from '@/content/japanese-how-to-say';
import { jaWordLists, jaWordListHref } from '@/content/japanese-words';
import { zhSayings, zhSayingHref } from '@/content/chinese-how-to-say';
import { TOPIK_LEVELS, topikLevelHref, hasLevelPage } from '@/content/topik';
import { STUDY_LEVELS, wordLevelHref, readingLevelHref } from '@/content/topik/levels';
import { zhPhrases, zhPhraseHref } from '@/content/chinese-phrases';
import { updates } from '@/content/updates';
import { competitors, compareHref, CHECKED } from '@/content/compare';

// Generated on each request. The API hostname does not resolve during
// `docker build`, and a prerender or ISR refresh that swallowed that failure
// shipped a 200 with zero songs. There is no `revalidate` on purpose.
export const dynamic = 'force-dynamic';

const STATIC_PAGES = [
    { path: '/', changeFrequency: 'weekly', priority: 1 },
    { path: '/analyze', changeFrequency: 'monthly', priority: 0.9 },
    { path: '/korean-sentence-analyzer', changeFrequency: 'monthly', priority: 0.9 },
    { path: '/japanese-sentence-analyzer', changeFrequency: 'monthly', priority: 0.9 },
    { path: '/chinese-sentence-analyzer', changeFrequency: 'monthly', priority: 0.9 },
    { path: '/korean-romanizer', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/korean-photo-translator', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/japanese-manga-translator', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/lyrics', changeFrequency: 'daily', priority: 0.9 },
    { path: '/learn', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/phrases', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/how-to-say', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/korean-words', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/grammar', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/japanese/grammar', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/japanese/phrases', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/japanese/how-to-say', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/chinese/how-to-say', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/chinese/phrases', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/topik', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/topik-words', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/topik-reading', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/topik-grammar', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/japanese-words', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/hangeul', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/pricing', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/alternatives', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/about', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/extension', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/speak', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/tutor', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/typing', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/compose', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/partners', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/app', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/lyrics/suggestions', changeFrequency: 'weekly', priority: 0.4 },
    { path: '/updates', changeFrequency: 'monthly', priority: 0.4 },
];

export default async function sitemap() {
    const pages = STATIC_PAGES.map(({ path, ...rest }) => ({ url: `${SITE_URL}${path}`, ...rest }));

    const songs = (await fetchSitemapSongs()).filter((lyric) => lyric.lyricId).map((lyric) => {
        // Same parser as VideoObject uploadDate. An unparseable dateCreated is
        // omitted: Next throws if <lastmod> is an Invalid Date.
        const published = lyricUploadDate(lyric.dateCreated);
        const entry = {
            url: `${SITE_URL}/lyrics/${lyric.lyricId}`,
            lastModified: published ? new Date(published) : undefined,
            changeFrequency: 'monthly',
            priority: 0.8,
        };
        const video = sitemapVideoEntry(lyric);
        if (video) {
            entry.videos = [{
                ...video,
                title: escapeSitemapText(video.title),
                description: escapeSitemapText(video.description),
            }];
        }
        return entry;
    });

    const guides = articles.map(({ meta }) => ({
        url: `${SITE_URL}/learn/${meta.slug}`,
        lastModified: new Date(meta.updated || meta.published),
        changeFrequency: 'monthly',
        priority: 0.9,
    }));

    const phrasePages = phrases.map((p) => ({
        url: `${SITE_URL}${phraseHref(p)}`,
        changeFrequency: 'monthly',
        priority: 0.7,
    }));

    const sayingPages = sayings.map((s) => ({
        url: `${SITE_URL}${sayingHref(s)}`,
        changeFrequency: 'monthly',
        priority: 0.7,
    }));

    const wordListPages = wordLists.map((l) => ({
        url: `${SITE_URL}${wordListHref(l)}`,
        changeFrequency: 'monthly',
        priority: 0.7,
    }));

    const grammarPages = patterns.map((g) => ({
        url: `${SITE_URL}${patternHref(g)}`,
        changeFrequency: 'monthly',
        priority: 0.7,
    }));

    const jaGrammarPages = jaPatterns.map((g) => ({
        url: `${SITE_URL}${jaPatternHref(g)}`,
        changeFrequency: 'monthly',
        priority: 0.7,
    }));

    const jaPhrasePages = jaPhrases.map((p) => ({
        url: `${SITE_URL}${jaPhraseHref(p)}`,
        changeFrequency: 'monthly',
        priority: 0.7,
    }));

    const jaSayingPages = jaSayings.map((s) => ({
        url: `${SITE_URL}${jaSayingHref(s)}`,
        changeFrequency: 'monthly',
        priority: 0.7,
    }));

    const zhSayingPages = zhSayings.map((s) => ({
        url: `${SITE_URL}${zhSayingHref(s)}`,
        changeFrequency: 'monthly',
        priority: 0.7,
    }));

    const topikPages = TOPIK_LEVELS.filter((l) => hasLevelPage(l.level)).map((l) => ({
        url: `${SITE_URL}${topikLevelHref(l.level)}`,
        changeFrequency: 'weekly',
        priority: 0.8,
    }));

    const topikStudyPages = STUDY_LEVELS.flatMap((l) => [wordLevelHref(l.level), readingLevelHref(l.level)]).map((path) => ({
        url: `${SITE_URL}${path}`,
        changeFrequency: 'weekly',
        priority: 0.8,
    }));

    const zhPhrasePages = zhPhrases.map((p) => ({
        url: `${SITE_URL}${zhPhraseHref(p)}`,
        changeFrequency: 'monthly',
        priority: 0.7,
    }));

    const jaWordListPages = jaWordLists.map((l) => ({
        url: `${SITE_URL}${jaWordListHref(l)}`,
        changeFrequency: 'monthly',
        priority: 0.8,
    }));

    const comparePages = competitors.map((c) => ({
        url: `${SITE_URL}${compareHref(c)}`,
        lastModified: new Date(CHECKED),
        changeFrequency: 'monthly',
        priority: 0.7,
    }));

    const posts = updates.map((post) => ({
        url: `${SITE_URL}/updates/${post.slug}`,
        lastModified: new Date(post.published),
        changeFrequency: 'yearly',
        priority: 0.4,
    }));

    return [...pages, ...artistHubSitemapEntries(SITE_URL), ...guides, ...phrasePages, ...sayingPages, ...wordListPages, ...grammarPages, ...jaGrammarPages, ...jaPhrasePages, ...jaSayingPages, ...jaWordListPages, ...zhSayingPages, ...zhPhrasePages, ...topikPages, ...topikStudyPages, ...comparePages, ...posts, ...songs];
}
