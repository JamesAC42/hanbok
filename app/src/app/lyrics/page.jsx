import LyricsShell from '@/components/lyrics/LyricsShell';
import LyricsHub from '@/components/lyrics/LyricsHub';
import { getPublishedLyricsCatalog } from '@/lib/publishedLyrics';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { groupLyrics, songHref, songLinkLabel } from '@/lib/lyricsCatalog';
import { buildItemList } from '@/lib/structuredData';

// The index canonical lives on this page. The lyrics layout used to set
// canonical: '/lyrics' for the whole segment, so an unknown song 404 inherited it.
export const metadata = {
    alternates: { canonical: '/lyrics' },
};

// Literal on purpose: Next reads this export statically and rejects an imported binding.
// Keep it equal to PUBLISHED_LYRICS_REVALIDATE in src/lib/publishedLyrics.js.
export const revalidate = 3600;

export default async function LyricsPage() {
    const { lyrics, unavailable } = await getPublishedLyricsCatalog();
    // Same order as the "All songs" sections: artist groups, then each group's songs.
    // "New this week" repeats some of these links and is not a second list.
    const songs = groupLyrics(lyrics).flatMap((group) => group.songs);
    const itemList = buildItemList({
        name: 'Lyrics',
        url: `${SITE_URL}/lyrics`,
        items: songs.map((song) => ({
            name: songLinkLabel(song),
            url: `${SITE_URL}${songHref(song)}`,
        })),
    });
    return (
        <LyricsShell>
            {itemList ? <JsonLd data={itemList} /> : null}
            <LyricsHub lyrics={lyrics} unavailable={unavailable} />
        </LyricsShell>
    );
}
