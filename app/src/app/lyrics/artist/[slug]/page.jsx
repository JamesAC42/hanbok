import Link from 'next/link';
import { notFound } from 'next/navigation';
import LyricsShell from '@/components/lyrics/LyricsShell';
import {
    ARTIST_HUBS,
    artistHubBySlug,
    artistHubPath,
    artistHubTitle,
    songsForArtist,
} from '@/lib/artistHubs';
import { songHref } from '@/lib/lyricsCatalog';
import { getPublishedLyricsCatalog } from '@/lib/publishedLyrics';
import styles from '@/styles/pages/lyrics.module.scss';

// Literal on purpose: Next reads this export statically and rejects an imported binding.
// Keep it equal to PUBLISHED_LYRICS_REVALIDATE in src/lib/publishedLyrics.js.
export const revalidate = 3600;

// Unknown slugs 404. These four are the only artist hubs.
export const dynamicParams = false;

export function generateStaticParams() {
    return ARTIST_HUBS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const hub = artistHubBySlug(slug);
    if (!hub) notFound();
    const title = artistHubTitle(hub);
    const path = artistHubPath(hub);
    return {
        title,
        description: hub.description,
        alternates: { canonical: path },
    };
}

export default async function ArtistLyricsPage({ params }) {
    const { slug } = await params;
    const hub = artistHubBySlug(slug);
    if (!hub) notFound();

    const { lyrics, unavailable } = await getPublishedLyricsCatalog();
    const songs = songsForArtist(lyrics, hub);
    const title = artistHubTitle(hub);

    return (
        <LyricsShell>
            <div className={styles.lyricsHero}>
                <div>
                    <p className={styles.artistCrumb}>
                        <Link href="/lyrics">Lyrics</Link>
                    </p>
                    <h1 className={styles.heroTitle}>{title}</h1>
                    <p className={styles.heroSubtitle}>{hub.description}</p>
                </div>
            </div>

            <div className={styles.lyricsHomeContainer}>
                <div className={styles.mainContent}>
                    {unavailable ? (
                        <p className={styles.unavailable} role="status">
                            Songs could not be loaded just now. Refresh this page in a moment.
                        </p>
                    ) : songs.length === 0 ? (
                        <p className={styles.empty}>No published songs for this artist yet.</p>
                    ) : (
                        <>
                            <h2 className={styles.sectionTitle}>
                                Songs
                                <span className={styles.songCount}>{songs.length}</span>
                            </h2>
                            <section className={styles.lyricsSection}>
                                <ul>
                                    {songs.map((song) => (
                                        <li key={song.lyricId}>
                                            <Link href={songHref(song)}>
                                                <span className={styles.songTitle}>{song.title || 'Untitled'}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        </>
                    )}
                </div>
            </div>
        </LyricsShell>
    );
}
