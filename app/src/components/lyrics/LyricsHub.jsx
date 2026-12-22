'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useAdmin } from '@/contexts/AdminContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { IcSharpQueueMusic } from '@/components/icons/MusicLyrics';
import { BasilEyeSolid } from '@/components/icons/Eye';
import { MaterialSymbolsChatBubbleOutline } from '@/components/icons/ChatBubble';
import {
    ARTIST_HUBS,
    artistHubPath,
    artistHubTitle,
    hubForArtist,
} from '@/lib/artistHubs';
import {
    GENRE_FILTERS,
    filterLyrics,
    genreLabel,
    groupLyrics,
    recentLyrics,
    songHref,
    songLinkLabel,
} from '@/lib/lyricsCatalog';
import styles from '@/styles/pages/lyrics.module.scss';
import { usePlayStoreApp } from '@/lib/pwa';

// Search and category chips filter the list the server already rendered.
// The first render uses "All" and an empty query, so every song is an <a>.
export default function LyricsHub({ lyrics, unavailable }) {
    // Comments and song suggestions are hidden inside the Play Store app.
    const playApp = usePlayStoreApp();
    const { t } = useLanguage();
    const { user } = useAuth();
    const { isAdmin } = useAdmin();
    const [query, setQuery] = useState('');
    const [genre, setGenre] = useState('all');

    const songs = useMemo(() => filterLyrics(lyrics, { query, genre }), [lyrics, query, genre]);
    const groups = useMemo(() => groupLyrics(songs), [songs]);
    const fresh = useMemo(
        () => (genre === 'all' && !query.trim() ? recentLyrics(lyrics) : []),
        [lyrics, genre, query],
    );
    const filtering = genre !== 'all' || query.trim().length > 0;

    return (
        <>
            <div className={styles.lyricsHero}>
                <img className={styles.heroArt} src="/images/topics/lyrics.webp" alt="" width="160" height="125" />
                <div>
                    <h1 className={styles.heroTitle}>{t('lyrics.title', 'Lyrics')}</h1>
                    <p className={styles.heroSubtitle}>
                        {t('lyrics.description', 'Find detailed translations and breakdowns of your favorite songs')}
                    </p>
                </div>
            </div>

            <div className={styles.lyricsHomeContainer}>
                <div className={styles.mainContent}>
                    <nav className={styles.artistHubs} aria-label="Artists">
                        <h2 className={styles.sectionTitle}>Artists</h2>
                        <ul>
                            {ARTIST_HUBS.map((hub) => (
                                <li key={hub.slug}>
                                    <Link href={artistHubPath(hub)}>{artistHubTitle(hub)}</Link>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className={styles.toolbar}>
                        <label className={styles.searchLabel}>
                            <span className={styles.searchLabelText}>{t('lyrics.search.label', 'Search songs')}</span>
                            <input
                                type="search"
                                className={styles.search}
                                value={query}
                                placeholder={t('lyrics.search.placeholder', 'Song or artist')}
                                onChange={(e) => setQuery(e.target.value)}
                            />
                        </label>
                        <div className={styles.filters} role="group" aria-label={t('lyrics.categories.title', 'Categories')}>
                            {GENRE_FILTERS.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    className={`${styles.filter} ${genre === item.id ? styles.filterOn : ''}`}
                                    aria-pressed={genre === item.id}
                                    onClick={() => setGenre(item.id)}
                                >
                                    {item.id === 'all' ? t('lyrics.filters.all', 'All') : item.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {unavailable ? (
                        <p className={styles.unavailable} role="status">
                            <img className={styles.emptyArt} src="/images/topics/lyrics.webp" alt="" width="160" height="125" loading="lazy" />
                            {t('lyrics.status.unavailable', 'Songs could not be loaded just now. Refresh this page in a moment.')}
                        </p>
                    ) : (
                        <>
                            {fresh.length > 0 && (
                                <div className={styles.newThisWeekSection}>
                                    <h2 className={styles.sectionTitle}>{t('lyrics.newThisWeek.title', 'New This Week')}</h2>
                                    <div className={styles.recentLyricsList}>
                                        {fresh.map((lyric) => (
                                            <Link
                                                key={lyric.lyricId}
                                                href={songHref(lyric)}
                                                className={styles.recentLyricCard}
                                            >
                                                <span className={styles.recentLyricIcon}><IcSharpQueueMusic /></span>
                                                <div className={styles.recentLyricInfo}>
                                                    <h3>{lyric.title}</h3>
                                                    <p>{lyric.anime || lyric.artist}</p>
                                                    <div className={styles.recentLyricMeta}>
                                                        {genreLabel(lyric.genre) && (
                                                            <span className={styles.recentLyricGenre}>{genreLabel(lyric.genre)}</span>
                                                        )}
                                                        <span className={styles.recentLyricViewCount}>
                                                            <BasilEyeSolid />
                                                            {lyric.viewCount}
                                                        </span>
                                                        {!playApp && (
<span className={styles.recentLyricCommentCount}>
                                                            <MaterialSymbolsChatBubbleOutline />
                                                            {lyric.commentCount}
                                                        </span>)}
                                                    </div>
                                                </div>
                                                <div className={styles.newBadge}>{t('lyrics.newThisWeek.badge', 'NEW')}</div>
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <h2 className={styles.sectionTitle}>
                                {filtering
                                    ? t('lyrics.filters.matches', 'Matching songs')
                                    : t('lyrics.filters.allSongs', 'All songs')}
                                <span className={styles.songCount}>{songs.length}</span>
                            </h2>

                            {songs.length === 0 ? (
                                <p className={styles.empty}>
                                    <img className={styles.emptyArt} src="/images/topics/questions.webp" alt="" width="160" height="125" loading="lazy" />
                                    {t('lyrics.filters.none', 'No songs match that search.')}
                                </p>
                            ) : (
                                <div className={styles.lyricsList}>
                                    {groups.map((group) => {
                                        const hub = hubForArtist(group.artist);
                                        return (
                                            <section key={group.artist} className={styles.lyricsSection}>
                                                <h3>
                                                    {hub ? (
                                                        <Link href={artistHubPath(hub)} className={styles.artistHeadingLink}>{group.artist}</Link>
                                                    ) : group.artist}
                                                </h3>
                                                <ul>
                                                    {group.songs.map((song) => (
                                                        <li key={song.lyricId}>
                                                            <Link href={songHref(song)}>
                                                                <div className={styles.songItemContent}>
                                                                    <span className={styles.songTitle}>{songLinkLabel(song)}</span>
                                                                    <span className={styles.songViewCount}>
                                                                        <BasilEyeSolid />
                                                                        {song.viewCount}
                                                                    </span>
                                                                    {!playApp && (
<span className={styles.songCommentCount}>
                                                                        <MaterialSymbolsChatBubbleOutline />
                                                                        {song.commentCount}
                                                                    </span>)}
                                                                </div>
                                                            </Link>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </section>
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    )}
                </div>

                <div className={styles.sidebarContainer}>
                    {user && (
                        <div className={styles.favoritesPanel}>
                            <h2>{t('lyrics.favorites.sidebarTitle', 'My Favorites')}</h2>
                            <p>{t('lyrics.favorites.sidebarDescription', 'Access your personal collection of favorite songs')}</p>
                            <Link href="/lyrics/favorites" className={styles.favoritesButton}>
                                {t('lyrics.favorites.sidebarButton', 'View Favorites')}
                            </Link>
                        </div>
                    )}

                    <div className={styles.suggestionsPanel}>
                        <h2>{t('lyrics.suggestBox.title', 'Suggest Songs!')}</h2>
                        <p>{playApp ? 'Submit a song you want broken down.' : t('lyrics.suggestBox.description', 'Submit a song you want broken down, or vote on one someone else asked for.')}</p>
                        <Link href="/lyrics/suggestions" className={styles.suggestButton}>
                            {t('lyrics.suggestBox.button', 'Suggest a Song')}
                        </Link>
                    </div>

                    {isAdmin(user?.email) && (
                        <div className={styles.adminPanel}>
                            <h2>Admin Panel</h2>
                            <Link href="/lyrics/admin" className={styles.adminButton}>
                                {t('lyrics.adminPanel', 'Admin Panel')}
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
