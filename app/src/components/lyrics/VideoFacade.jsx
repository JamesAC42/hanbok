'use client';
import { useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { youtubeVideoId, youtubeWatchUrl } from '@/lib/lyricVideo';
import styles from '@/styles/pages/lyrics.module.scss';

// The song's video as a thumbnail until someone presses play, so the page
// doesn't load YouTube's player (about 1 MB of script) for every visitor.
// The watch link is a real anchor in the server HTML. The iframe stays
// unmounted until the click, and the thumbnail stays lazy so it is not LCP.
export default function VideoFacade({ id, title, source = 'lyrics_page' }) {
    const [playing, setPlaying] = useState(false);
    const [thumb, setThumb] = useState(true);
    const img = useRef(null);
    const videoId = youtubeVideoId(id);
    // A thumbnail that failed before the page hydrated never fires onError.
    useEffect(() => {
        const el = img.current;
        if (el && el.complete && !el.naturalWidth) setThumb(false);
    }, []);
    if (!videoId) return null;
    const watch = (
        <a className={styles.youtubeWatch} href={youtubeWatchUrl(videoId)} target="_blank" rel="noopener noreferrer">
            Watch on YouTube
        </a>
    );
    if (playing) {
        return (
            <div className={styles.videoBlock}>
                <div className={styles.video}>
                    <iframe
                        src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
                        title={`${title} video`}
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                    />
                </div>
                {watch}
            </div>
        );
    }
    return (
        <div className={styles.videoBlock}>
            <button type="button" className={`${styles.video} ${styles.videoFacade} ${thumb ? '' : styles.noThumb}`}
                onClick={() => { setPlaying(true); track('lyric_video_play', { source }); }}
                aria-label={`Play the ${title} video`}>
                {thumb && <img ref={img} src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" onError={() => setThumb(false)} />}
                <span className={styles.videoPlay} aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="28" height="28"><path fill="currentColor" d="M8 5v14l11-7z" /></svg>
                </span>
                <span className={styles.videoLabel}>Play the song</span>
            </button>
            {watch}
        </div>
    );
}
