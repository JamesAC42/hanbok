import LyricsShell from '@/components/lyrics/LyricsShell';
import LyricsHub from '@/components/lyrics/LyricsHub';
import { getPublishedLyricsCatalog } from '@/lib/publishedLyrics';

// Literal on purpose: Next reads this export statically and rejects an imported binding.
// Keep it equal to PUBLISHED_LYRICS_REVALIDATE in src/lib/publishedLyrics.js.
export const revalidate = 3600;

export default async function LyricsPage() {
    const { lyrics, unavailable } = await getPublishedLyricsCatalog();
    return (
        <LyricsShell>
            <LyricsHub lyrics={lyrics} unavailable={unavailable} />
        </LyricsShell>
    );
}
