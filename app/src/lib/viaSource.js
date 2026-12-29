// Where a page view came from, as one short word for analytics events:
// ad, smoke, google, search, social, site, direct or other. `referrer` stays the one from
// the first page load, so a visitor who clicks on to a second page keeps it.
const has = (host, names) => names.some((n) => host.split('.').includes(n));

export const viaSource = (search = '', referrer = '', ownHost = '') => {
    const q = new URLSearchParams(search);
    if ((q.get('utm_source') || '').includes('smoke')) return 'smoke';
    if (/paid|cpc|ppc/i.test(q.get('utm_medium') || '')) return 'ad';
    if (!referrer) return 'direct';
    let host;
    try { host = new URL(referrer).hostname.toLowerCase(); } catch { return 'other'; }
    if (ownHost && host === ownHost.toLowerCase()) return 'site';
    if (has(host, ['gm'])) return 'other';
    if (has(host, ['google', 'googlequicksearchbox'])) return 'google';
    if (has(host, ['bing', 'duckduckgo', 'yahoo', 'ecosia', 'naver', 'yandex', 'baidu', 'brave'])) return 'search';
    if (has(host, ['facebook', 'instagram', 'threads', 'tiktok', 'reddit', 'pinterest', 'youtube', 't', 'x', 'twitter'])) return 'social';
    return 'other';
};
