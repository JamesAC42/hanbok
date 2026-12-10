import { apiInternalUrl } from './apiInternalUrl.js';

// Songs for sitemap.xml. Throws when the API is unreachable or does not
// report success, so Next responds with an error instead of a 200 whose
// song list is empty because the fetch failed.
export async function fetchSitemapSongs() {
    const res = await fetch(`${apiInternalUrl()}/api/lyrics/sitemap`, { cache: 'no-store' });
    if (!res.ok) {
        throw new Error(`Sitemap lyrics request failed (${res.status})`);
    }
    const data = await res.json();
    if (!data || data.success !== true || !Array.isArray(data.lyrics)) {
        throw new Error('Sitemap lyrics request did not return a song list');
    }
    return data.lyrics;
}
