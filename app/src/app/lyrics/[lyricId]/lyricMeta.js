// Hand-written title and description for the two songs whose queries the
// default template misses. Keys are the lyricId slugs from Search Console:
// https://hanbokstudy.com/lyrics/woodz-drowning
// https://hanbokstudy.com/lyrics/stray-kids-gods-menu
// The root layout appends " | Hanbok", so these titles do not.

const LYRIC_META_OVERRIDES = {
    'woodz-drowning': {
        title: 'Drowning lyrics: Woodz (Cho Seung-youn) English translation',
        description: 'Drowning by Woodz (Cho Seung-youn): full lyrics with a line-by-line English translation, plus study notes on the key Korean words and grammar. Tap any line for a full breakdown.',
    },
    'stray-kids-gods-menu': {
        description: "cooking like a chef, I'm a 5 star Michelin. God's Menu by Stray Kids: full lyrics with a line-by-line English translation, plus study notes on the key Korean words and grammar. Tap any line for a full breakdown.",
    },
};

export function lyricPageMeta(lyric, language) {
    const title = `${lyric.title}${lyric.artist ? ` (${lyric.artist})` : ''} Lyrics: English Translation & Meaning`;
    const description = `${lyric.title}${lyric.artist ? ` by ${lyric.artist}` : ''}: full lyrics with a line-by-line English translation, plus study notes on the key ${language} words and grammar. Tap any line for a full breakdown.`;
    const key = typeof lyric.lyricId === 'string' ? lyric.lyricId.trim() : '';
    const override = LYRIC_META_OVERRIDES[key];
    if (!override) return { title, description };
    return {
        title: override.title ?? title,
        description: override.description ?? description,
    };
}
