import { connection } from 'next/server';
import { apiGet } from '@/lib/seo';
import { catalogFromApi } from '@/lib/lyricsCatalog';

// Same published catalog the rest of the site already uses (`GET /api/lyrics`).
// PR 1's slim sitemap endpoint is not available yet, and it would only return ids.
export const PUBLISHED_LYRICS_REVALIDATE = 3600;

// Fetch published songs for the hub. A failed fetch must not become the HTML
// that ships: `apiGet` turns a down API into null, and a successful render of
// that null would be stored for `revalidate` (or, at `next build`, as the
// static page). `connection()` opts that render out of the route cache, so
// the build still finishes and the next request tries the catalog again.
export async function getPublishedLyricsCatalog() {
    const data = await apiGet('/api/lyrics', { revalidate: PUBLISHED_LYRICS_REVALIDATE });
    const catalog = catalogFromApi(data);
    if (catalog.unavailable) await connection();
    return catalog;
}
