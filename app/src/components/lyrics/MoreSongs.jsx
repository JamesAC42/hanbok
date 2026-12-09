import Link from 'next/link';
import { apiGet } from '@/lib/seo';
import styles from '@/styles/components/studynotes.module.scss';

// Other songs to study next: same artist first, then the most read songs in
// the same language. Links help readers (and Google) find the rest of the library.
export default async function MoreSongs({ lyric, limit = 6 }) {
    const data = await apiGet('/api/lyrics', { revalidate: 3600 });
    const all = (data?.lyrics || []).filter((l) => l.lyricId !== lyric.lyricId);
    const sameArtist = all.filter((l) => lyric.artist && l.artist === lyric.artist);
    const sameLanguage = all
        .filter((l) => l.language === lyric.language && !sameArtist.includes(l))
        .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0));
    const songs = [...sameArtist.slice(0, 3), ...sameLanguage].slice(0, limit);
    if (!songs.length) return null;
    return (
        <section className={styles.more} aria-labelledby="more-songs">
            <h2 id="more-songs" className={styles.sectionTitle}>More songs to learn from</h2>
            <ul className={styles.moreList}>
                {songs.map((s) => (
                    <li key={s.lyricId}>
                        <Link href={`/lyrics/${s.lyricId}`}>
                            <b>{s.title}</b>
                            {s.artist && <span>{s.artist}</span>}
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
