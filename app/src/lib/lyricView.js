// One view per browser session, after paint. Skips known crawlers so a
// Googlebot render does not write lyric_views. The SSR read does not count.
const CRAWLER = /googlebot|adsbot-google|mediapartners-google|google-inspectiontool|storebot-google|bingbot|slurp|duckduckbot|baiduspider|yandexbot|sogou|exabot|facebot|facebookexternalhit|ia_archiver|applebot|semrushbot|ahrefsbot|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|amazonbot|linkedinbot|twitterbot|embedly|quora link preview|pinterestbot|redditbot|whatsapp|telegrambot|discordbot|slackbot|headlesschrome|lighthouse|pagespeed/i;

const seen = new Set();

export function recordLyricView(lyricId) {
    if (!lyricId || typeof window === 'undefined') return;
    if (CRAWLER.test(navigator.userAgent || '')) return;
    const key = `hanbok:lyric-view:${lyricId}`;
    if (seen.has(key)) return;
    seen.add(key);
    try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, '1');
    } catch { /* private mode: the in-memory set still dedupes this load */ }
    fetch(`/api/lyrics/${encodeURIComponent(lyricId)}/view`, {
        method: 'POST',
        keepalive: true,
    }).catch(() => {});
}
