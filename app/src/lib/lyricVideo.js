import { classifyLyricPage } from './lyricMetadata.js';

// YouTube ids on lyric documents, and the VideoObject we emit for them.
// The admin form stores an 11-character id (it runs youtubeId() on blur).
// A pasted watch, share, shorts, embed, or live URL is accepted too, then
// checked against the same id shape. Anything else is not a video.

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

// The id has to end at 11 characters. A longer token is not a YouTube id.
const YOUTUBE_URL_ID = /(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/;

export function youtubeVideoId(value) {
    if (typeof value !== 'string') return null;
    const text = value.trim();
    if (!text) return null;
    if (YOUTUBE_ID.test(text)) return text;
    const match = text.match(YOUTUBE_URL_ID);
    return match ? match[1] : null;
}

export function youtubeWatchUrl(id) {
    return `https://www.youtube.com/watch?v=${id}`;
}

// dateCreated on the lyric document, when it is actually a date.
// Missing, blank, and unparseable values are omitted. Never invent a date.
export function lyricUploadDate(value) {
    let date = null;
    if (value instanceof Date) {
        date = value;
    } else if (typeof value === 'string') {
        const text = value.trim();
        if (!text) return null;
        date = new Date(text);
    } else {
        return null;
    }
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString();
}

// Schema.org VideoObject for a song page. Null when there is no real video id.
// uploadDate is set only from a valid date on the lyric document.
export function buildVideoObject({ name, description, youtubeUrl, dateCreated } = {}) {
    const id = youtubeVideoId(youtubeUrl);
    if (!id || typeof name !== 'string' || !name.trim()) return null;
    const video = {
        '@context': 'https://schema.org',
        '@type': 'VideoObject',
        name,
        description: typeof description === 'string' ? description : '',
        thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        embedUrl: `https://www.youtube.com/embed/${id}`,
    };
    const uploadDate = lyricUploadDate(dateCreated);
    if (uploadDate) video.uploadDate = uploadDate;
    return video;
}

// Same name the song page passes to buildVideoObject (`songLabel` in seo.js).
// Inlined so this module does not import the server fetch helper.
function videoName(lyric) {
    return lyric.artist ? `${lyric.title} by ${lyric.artist}` : lyric.title;
}

// Next.js 15 writes <video:title> and <video:description> as raw text.
// Escape the characters that would make the sitemap XML ill-formed.
const XML_TEXT = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

export function escapeSitemapText(value) {
    return String(value).replace(/[&<>]/g, (char) => XML_TEXT[char]);
}

// One sitemap video for a published song, or null when the page would not
// emit a VideoObject. title/description/thumbnail/player/publication_date
// match that VideoObject (name, description, thumbnailUrl, embedUrl, uploadDate).
// Description uses the same lyric-page overrides (woodz-drowning,
// stray-kids-gods-menu). publication_date is omitted unless dateCreated parses.
// Text is not XML-escaped here; call escapeSitemapText on title and description
// before handing the entry to Next.
export function sitemapVideoEntry(lyric) {
    if (!lyric || typeof lyric !== 'object') return null;
    const page = classifyLyricPage(lyric);
    const video = buildVideoObject({
        name: videoName(lyric),
        description: page.metadata?.description,
        youtubeUrl: lyric.youtubeUrl,
        dateCreated: lyric.dateCreated,
    });
    if (!video) return null;
    const entry = {
        title: video.name,
        thumbnail_loc: video.thumbnailUrl,
        description: video.description,
        player_loc: video.embedUrl,
    };
    if (video.uploadDate) entry.publication_date = video.uploadDate;
    return entry;
}
