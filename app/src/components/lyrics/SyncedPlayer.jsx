'use client';
import { useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { youtubeVideoId, youtubeWatchUrl } from '@/lib/lyricVideo';
import styles from '@/styles/pages/lyrics.module.scss';

// The song's video with the lyrics following along. A thumbnail until someone
// presses play (YouTube's player script is about 1 MB), then YouTube's iframe
// player, read four times a second so the page can light the line being sung.
// The parent gets the time through onTime(seconds) and a seek(seconds)
// function through playerRef, so a tap on a line can jump the song there.

let ytReady = null;
const loadYouTube = () => {
    if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (!ytReady) {
        ytReady = new Promise((resolve, reject) => {
            const before = window.onYouTubeIframeAPIReady;
            window.onYouTubeIframeAPIReady = () => {
                if (typeof before === 'function') before();
                resolve(window.YT);
            };
            const script = document.createElement('script');
            script.src = 'https://www.youtube.com/iframe_api';
            script.async = true;
            script.onerror = () => { ytReady = null; reject(new Error('YouTube player failed to load')); };
            document.head.appendChild(script);
        });
    }
    return ytReady;
};

export default function SyncedPlayer({ id, title, source = 'lyrics_sync', onTime, onEnded, playerRef, nudge = 0, onNudge }) {
    const videoId = youtubeVideoId(id);
    const [state, setState] = useState('idle'); // idle | loading | playing | paused | ended | failed
    const [thumb, setThumb] = useState(true);
    const box = useRef(null);
    const player = useRef(null);
    const timer = useRef(null);
    const img = useRef(null);
    const callbacks = useRef({ onTime, onEnded });
    callbacks.current = { onTime, onEnded };

    useEffect(() => {
        const el = img.current;
        if (el && el.complete && !el.naturalWidth) setThumb(false);
    }, []);

    useEffect(() => () => {
        clearInterval(timer.current);
        try { player.current?.destroy(); } catch { /* already gone */ }
        if (playerRef?.current?.owner === box) playerRef.current = null;
    }, [playerRef]);

    if (!videoId) return null;

    const tick = () => {
        const p = player.current;
        if (!p?.getCurrentTime) return;
        callbacks.current.onTime?.(p.getCurrentTime());
    };

    const start = async () => {
        if (state !== 'idle' && state !== 'failed') return;
        setState('loading');
        track('lyric_sync_play', { source });
        try {
            const YT = await loadYouTube();
            const mount = document.createElement('div');
            box.current.replaceChildren(mount);
            player.current = new YT.Player(mount, {
                videoId,
                host: 'https://www.youtube-nocookie.com',
                width: '100%',
                height: '100%',
                playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 },
                events: {
                    onReady: (e) => { e.target.playVideo?.(); },
                    onStateChange: (e) => {
                        const S = YT.PlayerState;
                        if (e.data === S.PLAYING) {
                            setState('playing');
                            clearInterval(timer.current);
                            timer.current = setInterval(tick, 250);
                        } else if (e.data === S.PAUSED) {
                            setState('paused');
                            clearInterval(timer.current);
                            tick();
                        } else if (e.data === S.ENDED) {
                            setState('ended');
                            clearInterval(timer.current);
                            callbacks.current.onTime?.(null);
                            callbacks.current.onEnded?.();
                        }
                    },
                    onError: () => setState('failed'),
                },
            });
            if (playerRef) {
                playerRef.current = {
                    owner: box,
                    seek: (t) => {
                        const p = player.current;
                        if (!p?.seekTo) return;
                        p.seekTo(Math.max(0, t), true);
                        p.playVideo?.();
                        callbacks.current.onTime?.(Math.max(0, t));
                    },
                };
            }
        } catch {
            setState('failed');
        }
    };

    const active = state !== 'idle';
    return (
        <div className={styles.videoBlock}>
            <div className={`${styles.video} ${active ? '' : styles.videoFacade} ${thumb ? '' : styles.noThumb}`}>
                <div ref={box} className={styles.syncFrame} />
                {!active || state === 'failed' ? (
                    <button type="button" className={styles.syncStart} onClick={start} aria-label={`Play ${title} with the lyrics following along`}>
                        {thumb && <img ref={img} src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" onError={() => setThumb(false)} />}
                        <span className={styles.videoPlay} aria-hidden="true">
                            <svg viewBox="0 0 24 24" width="28" height="28"><path fill="currentColor" d="M8 5v14l11-7z" /></svg>
                        </span>
                        <span className={styles.videoLabel}>{state === 'failed' ? 'Try again' : 'Play, the lyrics follow'}</span>
                    </button>
                ) : null}
            </div>
            <div className={styles.syncBar}>
                {active && state !== 'failed' ? (
                    <>
                        <span className={styles.syncLive}>{state === 'playing' ? 'Following the song' : state === 'ended' ? 'Song over' : 'Paused'}</span>
                        <span className={styles.syncNudge}>
                            <span className={styles.syncNudgeLabel}>Lyrics off?</span>
                            <button type="button" onClick={() => onNudge?.(-0.5)} aria-label="Show the lyrics half a second earlier">Earlier</button>
                            <button type="button" onClick={() => onNudge?.(0.5)} aria-label="Show the lyrics half a second later">Later</button>
                            {nudge ? <em>{nudge > 0 ? '+' : ''}{nudge.toFixed(1)}s</em> : null}
                        </span>
                    </>
                ) : (
                    <a className={styles.youtubeWatch} href={youtubeWatchUrl(videoId)} target="_blank" rel="noopener noreferrer">Watch on YouTube</a>
                )}
            </div>
        </div>
    );
}
