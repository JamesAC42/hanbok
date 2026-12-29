// Server-only helpers for what search engines see: the public site URL, fetches
// from the Express API during server rendering, and JSON-LD.
import { cache } from 'react';
import { supportedLanguages } from '@/translations/supportedLanguages';
import { apiInternalUrl } from '@/lib/apiInternalUrl';

export const SITE_URL = 'https://hanbokstudy.com';
export const SITE_NAME = 'Hanbok';

// The image build can't reach the API, so a page drawn there has no live data
// and would be served that way until its normal refresh time runs out.
const BUILDING = process.env.NEXT_PHASE === 'phase-production-build';

// timeoutMs: give up (and return null) after this long, for pages that can
// fall back to fetching in the browser instead of waiting on a slow API.
// freshAfterDeploy: the copy drawn at build time expires after a second, so
// the first visit after a deploy redraws the page with live data. Only for the
// few pages that show it (counts, songs, the sale strip): every page using it
// calls the API again after each deploy.
export async function apiGet(path, { revalidate = 0, timeoutMs = 0, freshAfterDeploy = false } = {}) {
    try {
        const seconds = freshAfterDeploy && BUILDING ? 1 : revalidate;
        const init = seconds ? { next: { revalidate: seconds } } : { cache: 'no-store' };
        if (timeoutMs) init.signal = AbortSignal.timeout(timeoutMs);
        const res = await fetch(`${apiInternalUrl()}${path}`, init);
        if (!res.ok) return null;
        return await res.json();
    } catch (err) {
        console.error(`SEO fetch failed for ${path}:`, err.message);
        return null;
    }
}

// One fetch per request even though generateMetadata and the page both ask.
// Cached for a few minutes. This GET does not increment lyric_views; the
// page records the view with POST /api/lyrics/:lyricId/view after paint.
//
// Null only when the API says the song doesn't exist (404), so the page can
// 404. Any other failure (API busy, timed out or down) throws instead, and
// Next serves its error page: search engines retry an error later, while a
// 404 can drop the song from the index. Next doesn't cache non-200 answers.
export const getPublicLyric = cache(async (lyricId) => {
    const path = `/api/lyrics/${encodeURIComponent(lyricId)}?language=en`;
    let res;
    try {
        res = await fetch(`${apiInternalUrl()}${path}`, { next: { revalidate: 300 } });
    } catch (err) {
        throw new Error(`Lyric API unreachable for ${path}: ${err.message}`);
    }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Lyric API answered ${res.status} for ${path}`);
    const data = await res.json();
    return data?.success && data.lyric?.published ? data.lyric : null;
});

export function languageName(code) {
    const name = supportedLanguages[code];
    if (!name) return '';
    if (name === 'chineseTraditional') return 'Chinese';
    return name.charAt(0).toUpperCase() + name.slice(1);
}

export function songLabel(lyric) {
    return lyric.artist ? `${lyric.title} by ${lyric.artist}` : lyric.title;
}

// Renders a JSON-LD block. "<" is escaped so lyric text can't close the tag.
export function JsonLd({ data }) {
    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
        />
    );
}
