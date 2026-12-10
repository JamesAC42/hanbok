import { supportedLanguages } from '../translations/supportedLanguages.js';

// Same naming as lib/seo.js languageName, kept here so this module does not
// pull the server fetch helper (and its `@/` import) into unit tests.
const languageName = (code) => {
    const name = supportedLanguages[code];
    if (!name) return '';
    if (name === 'chineseTraditional') return 'Chinese';
    return name.charAt(0).toUpperCase() + name.slice(1);
};

const SITE_NAME = 'Hanbok';

const buildLyricMetadata = (lyric) => {
    const language = languageName(lyric.language);
    const title = `${lyric.title}${lyric.artist ? ` (${lyric.artist})` : ''} Lyrics: English Translation & Meaning`;
    const description = `${lyric.title}${lyric.artist ? ` by ${lyric.artist}` : ''}: full lyrics with a line-by-line English translation, plus study notes on the key ${language} words and grammar. Tap any line for a full breakdown.`;
    const url = `/lyrics/${lyric.lyricId}`;

    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
};

// Unknown lyric ids are a real 404 from the page (`notFound()`). Next.js 15
// allows `notFound()` inside `generateMetadata` but does not require it: the
// status comes from the page, and an empty metadata object is what the other
// content routes return so metadata resolution stays quiet. Do not return a
// title or `robots: { index: false }` for a missing id. That was the soft 404
// (HTTP 200, noindex, layout canonical attached to the unknown URL).
export const classifyLyricPage = (lyric) => {
    if (!lyric) return { missing: true, metadata: {} };
    return { missing: false, metadata: buildLyricMetadata(lyric) };
};
