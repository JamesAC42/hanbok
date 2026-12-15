// Shared breakdown links: what a pasted /sentence/<id> link unfurls into
// (Discord, iMessage, Reddit, KakaoTalk) and the tagged URL the Share button copies.
// Also the copy of the sentence that /sentence/<id> draws on the server.
import { cache } from 'react';
import { apiGet } from '@/lib/seo';

const SENTENCE_KEY = /^(\d+|[A-Za-z0-9_-]{12})$/;

const summary = (sentence) => {
    const original = sentence?.analysis?.sentence?.original;
    if (!original) return null;
    return {
        original,
        translation: sentence.analysis.sentence.translation || '',
        originalLanguage: sentence.originalLanguage,
    };
};

// The breakdown page asks for the sentence on the server, so it arrives inside
// the HTML instead of after the scripts, the session check and another fetch.
// Asked without the visitor's cookie, so it only finds what anyone with the
// link may see (a sentence hidden from history comes back null, and the
// browser then asks with the cookie). Fresh on every request, shared by the
// page and generateMetadata. Gives up after 1 s so a slow API never holds the
// page; the browser then fetches it as it used to.
export const getPublicSentence = cache(async (sentenceId) => {
    if (!SENTENCE_KEY.test(String(sentenceId))) return null;
    const data = await apiGet(`/api/sentences/${sentenceId}`, { timeoutMs: 1000 });
    return data?.success && data.sentence?.analysis?.sentence ? data.sentence : null;
});

// Title and description for the page.
export const getSentenceSummary = async (sentenceId) => summary(await getPublicSentence(sentenceId));

// The unfurl image. Cached for an hour: crawlers ask for it again and again,
// and drawing it is expensive.
export const getSharedSentence = cache(async (sentenceId) => {
    if (!SENTENCE_KEY.test(String(sentenceId))) return null;
    const data = await apiGet(`/api/sentences/${sentenceId}`, { revalidate: 3600 });
    return summary(data?.success ? data.sentence : null);
});

export const clip = (text, max) => {
    const chars = Array.from(text || '');
    return chars.length > max ? `${chars.slice(0, max - 1).join('').trimEnd()}…` : chars.join('');
};
