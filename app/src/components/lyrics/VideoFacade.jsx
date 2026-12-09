'use client';
import { useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/lyrics.module.scss';

// The song's video as a thumbnail until someone presses play, so the page
// doesn't load YouTube's player (about 1 MB of script) for every visitor.
export default function VideoFacade({ id, title, source = 'lyrics_page' }) {
    const [playing, setPlaying] = useState(false);
    const [thumb, setThumb] = useState(true);
    const img = useRef(null);
    // A thumbnail that failed before the page hydrated never fires onError.
    useEffect(() => {
        const el = img.current;
        if (el && el.complete && !el.naturalWidth) setThumb(false);
    }, []);
    if (!id) return null;
    if (playing) {
        return (
            <div className={styles.video}>
                <iframe
                    src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
                    title={`${title} video`}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                />
            </div>
        );
    }
    return (
        <button type="button" className={`${styles.video} ${styles.videoFacade} ${thumb ? '' : styles.noThumb}`}
            onClick={() => { setPlaying(true); track('lyric_video_play', { source }); }}
            aria-label={`Play the ${title} video`}>
            {thumb && <img ref={img} src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" onError={() => setThumb(false)} />}
            <span className={styles.videoPlay} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="28" height="28"><path fill="currentColor" d="M8 5v14l11-7z" /></svg>
            </span>
            <span className={styles.videoLabel}>Play the song</span>
        </button>
    );
}
