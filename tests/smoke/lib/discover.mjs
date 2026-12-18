import { BASE_URL } from './target.mjs';

// Lyric pages and breakdowns live in each site's database, and staging has its
// own, so the test finds one that exists instead of hard-coding it.

const get = async (path) => {
    try {
        const res = await fetch(`${BASE_URL}${path}`, { redirect: 'follow', signal: AbortSignal.timeout(20_000) });
        return { ok: res.ok, status: res.status, text: () => res.text(), json: () => res.json() };
    } catch {
        return { ok: false, status: 0, text: async () => '', json: async () => null };
    }
};

let lyric = null;
// One of the most-read lyric pages, else the first published song (the list
// the sitemap is built from). Staging's database may have none.
export const findLyricPath = () => {
    lyric ??= (async () => {
        const preferred = process.env.SMOKE_LYRIC_PATH || '/lyrics/woodz-drowning';
        if ((await get(preferred)).ok) return preferred;
        const list = await (await get('/api/lyrics/sitemap')).json().catch(() => null);
        const id = (list?.lyrics || []).map((l) => l?.lyricId).find(Boolean);
        return id ? `/lyrics/${id}` : null;
    })();
    return lyric;
};

let sentence = null;
// A public breakdown. SMOKE_SENTENCE_ID picks one; otherwise the first of a few
// old numeric ids that opens without an account (sentences made before
// random links keep their numbers, server/lib/sentenceKeys.js).
export const findSentencePath = () => {
    sentence ??= (async () => {
        const ids = process.env.SMOKE_SENTENCE_ID
            ? [process.env.SMOKE_SENTENCE_ID]
            : [100, 200, 300, 500, 1000, 1500, 2000, 50, 20, 10, 5, 1];
        for (const id of ids) {
            const res = await get(`/api/sentences/${id}`);
            if (!res.ok) continue;
            const data = await res.json().catch(() => null);
            if (data?.success && data.sentence?.analysis?.sentence) return `/sentence/${id}`;
        }
        return null;
    })();
    return sentence;
};
