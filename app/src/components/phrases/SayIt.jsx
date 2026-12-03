'use client';
import { useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/adlanding.module.scss';

// Play the headline word out loud, at normal speed or slowed down. Uses the
// public word audio endpoint (cached per word on the server).
export default function SayIt({ text, lang = 'ko', translation, source = 'phrase_page' }) {
    const audioRef = useRef(null);
    const urlRef = useRef(null);
    const [state, setState] = useState(null); // null | 'loading' | 'normal' | 'slow' | 'error'

    const play = async (slow) => {
        track('phrase_audio_play', { source, slow: slow ? 1 : 0 });
        try {
            if (!urlRef.current) {
                setState('loading');
                const params = new URLSearchParams({ word: text, language: lang });
                if (translation) params.set('translation', translation);
                const res = await fetch(`/api/word-audio?${params}`);
                const data = await res.json();
                if (!res.ok || !data.audioUrl) throw new Error('no audio');
                urlRef.current = data.audioUrl;
            }
            if (!audioRef.current) audioRef.current = new Audio();
            const audio = audioRef.current;
            if (audio.src !== urlRef.current) audio.src = urlRef.current;
            audio.currentTime = 0;
            audio.playbackRate = slow ? 0.65 : 1;
            audio.preservesPitch = true;
            audio.onended = () => setState(null);
            setState(slow ? 'slow' : 'normal');
            await audio.play();
        } catch {
            setState('error');
        }
    };

    return (
        <span className={styles.sayIt}>
            <button type="button" className={styles.sayButton} onClick={() => play(false)}
                aria-label={`Play ${text}`} data-on={state === 'normal' || undefined} disabled={state === 'loading'}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
                <span>Listen</span>
            </button>
            <button type="button" className={styles.sayButtonSlow} onClick={() => play(true)}
                aria-label={`Play ${text} slowly`} data-on={state === 'slow' || undefined} disabled={state === 'loading'}>
                Slow
            </button>
            {state === 'error' && <small className={styles.sayError}>Audio didn&apos;t load</small>}
        </span>
    );
}
