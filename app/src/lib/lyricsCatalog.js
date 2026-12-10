// Pure helpers for the lyrics hub. The server page fetches the catalog; the
// client hub filters this same list. Default filters keep every song so the
// server HTML contains each <a href="/lyrics/...">.

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const GENRE_FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'kpop', label: 'K-Pop' },
    { id: 'jpop', label: 'J-Pop' },
    { id: 'anime', label: 'Anime' },
];

// Stored genres are inconsistent ("kpop" and "K-Pop"). Fold both into one key.
export function genreKey(genre) {
    const key = String(genre || '').toLowerCase().replace(/[^a-z]/g, '');
    if (key === 'kpop' || key === 'jpop' || key === 'anime') return key;
    return key || 'other';
}

export function genreLabel(genre) {
    const key = genreKey(genre);
    return GENRE_FILTERS.find((g) => g.id === key)?.label || genre || '';
}

export function slimLyric(lyric) {
    if (!lyric?.lyricId) return null;
    return {
        lyricId: String(lyric.lyricId),
        title: lyric.title || '',
        artist: lyric.artist || '',
        anime: lyric.anime || '',
        genre: genreKey(lyric.genre),
        language: lyric.language || '',
        viewCount: Number(lyric.viewCount) || 0,
        commentCount: Number(lyric.commentCount) || 0,
        dateCreated: lyric.dateCreated || null,
    };
}

// null / failed payloads stay unavailable so the page can refuse to cache them.
// A successful empty list is a real catalog, not a failed fetch.
export function catalogFromApi(data) {
    if (!data?.success || !Array.isArray(data.lyrics)) {
        return { lyrics: [], unavailable: true };
    }
    return {
        lyrics: data.lyrics.map(slimLyric).filter(Boolean),
        unavailable: false,
    };
}

export function songHref(lyric) {
    return `/lyrics/${encodeURIComponent(lyric.lyricId)}`;
}

export function songLinkLabel(lyric) {
    const title = lyric.title || 'Untitled';
    return lyric.artist ? `${lyric.artist} - ${title}` : title;
}

// Anime songs group by the show when we have one, so the heading is the
// series. Everything else groups by artist.
export function groupLabel(lyric) {
    if (genreKey(lyric.genre) === 'anime' && lyric.anime) return lyric.anime;
    return lyric.artist || 'Unknown artist';
}

export function groupLyrics(lyrics) {
    const map = new Map();
    for (const lyric of lyrics) {
        const label = groupLabel(lyric);
        if (!map.has(label)) {
            map.set(label, { artist: label, songs: [] });
        }
        map.get(label).songs.push(lyric);
    }
    return [...map.values()].sort((a, b) => a.artist.localeCompare(b.artist, 'en', { sensitivity: 'base' }));
}

export function filterLyrics(lyrics, { query = '', genre = 'all' } = {}) {
    const q = query.trim().toLowerCase();
    return lyrics.filter((lyric) => {
        if (genre !== 'all' && genreKey(lyric.genre) !== genre) return false;
        if (!q) return true;
        const hay = `${lyric.title} ${lyric.artist} ${lyric.anime}`.toLowerCase();
        return hay.includes(q);
    });
}

export function recentLyrics(lyrics, now = Date.now(), limit = 6) {
    return lyrics
        .filter((lyric) => {
            const t = lyric.dateCreated ? new Date(lyric.dateCreated).getTime() : NaN;
            return Number.isFinite(t) && now - t >= 0 && now - t <= WEEK_MS;
        })
        .sort((a, b) => new Date(b.dateCreated) - new Date(a.dateCreated))
        .slice(0, limit);
}
