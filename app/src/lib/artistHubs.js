// Artist lyric hubs. Search Console (lyrics pages, 2025-12-08 through
// 2026-12-07, apex and www impressions added) only supports these four.
// WOODZ has one published song and one ranking URL: Drowning, 81,372.
// The other three name their two highest-impression songs.
// Do not add hubs for anyone else from this export.

const HUB_DEFS = [
    {
        slug: 'woodz',
        artist: 'WOODZ',
        rankedSongs: ['Drowning'],
    },
    {
        slug: 'stray-kids',
        artist: 'Stray Kids',
        rankedSongs: ["God's Menu", 'Collision'],
    },
    {
        slug: 'enhypen',
        artist: 'ENHYPEN',
        rankedSongs: ['Moonstruck', 'Still Monster'],
    },
    {
        slug: 'day6',
        artist: 'DAY6',
        rankedSongs: ['Shoot Me', 'Love me or Leave me'],
    },
];

function describeRankedSongs(artist, songs) {
    const named = songs.length === 1
        ? songs[0]
        : `${songs.slice(0, -1).join(', ')} and ${songs[songs.length - 1]}`;
    return `${artist} lyrics in English, including ${named}. Korean lines with a line-by-line translation.`;
}

export const ARTIST_HUBS = HUB_DEFS.map((hub) => ({
    ...hub,
    description: describeRankedSongs(hub.artist, hub.rankedSongs),
}));

// "Stray Kids", "STRAY KIDS", and "WOODZ (Cho Seung-youn)" compare as one key.
// Parentheticals are the same person, not a different act.
export function artistKey(name) {
    return String(name || '')
        .toLowerCase()
        .normalize('NFKC')
        .replace(/\([^)]*\)/g, '')
        .replace(/[^a-z0-9]+/g, '');
}

export function artistHubBySlug(slug) {
    return ARTIST_HUBS.find((hub) => hub.slug === slug) || null;
}

export function hubForArtist(name) {
    const key = artistKey(name);
    if (!key) return null;
    return ARTIST_HUBS.find((hub) => artistKey(hub.artist) === key) || null;
}

export function artistHubPath(hub) {
    return `/lyrics/artist/${hub.slug}`;
}

// Title string only. The lyrics layout template appends " | Hanbok".
export function artistHubTitle(hub) {
    return `${hub.artist} lyrics in English`;
}

export function songsForArtist(lyrics, artistOrHub) {
    const name = typeof artistOrHub === 'string' ? artistOrHub : artistOrHub?.artist;
    const key = artistKey(name);
    if (!key) return [];
    return (Array.isArray(lyrics) ? lyrics : [])
        .filter((lyric) => artistKey(lyric?.artist) === key)
        .sort((a, b) => String(a.title).localeCompare(String(b.title), 'en', { sensitivity: 'base' })
            || String(a.lyricId).localeCompare(String(b.lyricId)));
}

export function artistHubSitemapEntries(siteUrl) {
    return ARTIST_HUBS.map((hub) => ({
        url: `${siteUrl}${artistHubPath(hub)}`,
        changeFrequency: 'weekly',
        priority: 0.8,
    }));
}
