'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/contexts/LanguageContext';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/adlanding.module.scss';
import { useListenTest } from '@/lib/listenTest';

// Play the headline word out loud, at normal speed or slowed down. Uses the
// public word audio endpoint (cached per text on the server).
// `sentence` ({ sentence, en }): once the word has played, offer it in that
// sentence, with a button that opens the full breakdown.
// `test`: on Korean phrase pages the listen-first test (lib/listenTest) shows
// that sentence step up front for side b.
const audioUrl = async (text, lang, translation) => {
    const params = new URLSearchParams({ word: text, language: lang });
    if (translation) params.set('translation', translation);
    const res = await fetch(`/api/word-audio?${params}`);
    const data = await res.json();
    if (!res.ok || !data.audioUrl) throw new Error('no audio');
    return data.audioUrl;
};

export default function SayIt({ text, lang = 'ko', translation, source = 'phrase_page', sentence, test = false }) {
    const router = useRouter();
    const { setLanguage } = useLanguage();
    const audioRef = useRef(null);
    const urls = useRef({});
    const [state, setState] = useState(null); // null | 'loading' | 'normal' | 'slow' | 'sentence' | 'error'
    const [next, setNext] = useState(false);
    const side = useListenTest(test && !!sentence);
    const upFront = side === 'b';

    useEffect(() => {
        if (!side) return;
        track('listen_test_view', { source, lv: side });
        if (side === 'b') setNext(true);
    }, [side, source]);

    const playText = async (key, value, valueTranslation, mode, slow = false) => {
        try {
            if (!urls.current[key]) {
                setState('loading');
                urls.current[key] = await audioUrl(value, lang, valueTranslation);
            }
            if (!audioRef.current) audioRef.current = new Audio();
            const audio = audioRef.current;
            if (audio.src !== urls.current[key]) audio.src = urls.current[key];
            audio.currentTime = 0;
            audio.playbackRate = slow ? 0.65 : 1;
            audio.preservesPitch = true;
            audio.onended = () => {
                setState(null);
                if (key === 'word' && sentence && !next) {
                    setNext(true);
                    track('phrase_listen_next_view', { source });
                }
            };
            setState(mode);
            await audio.play();
        } catch {
            setState('error');
        }
    };

    const playWord = (slow) => {
        track('phrase_audio_play', { source, slow: slow ? 1 : 0 });
        playText('word', text, translation, slow ? 'slow' : 'normal', slow);
    };

    const playSentence = () => {
        track('phrase_sentence_play', { source });
        playText('sentence', sentence.sentence, sentence.en, 'sentence');
    };

    const breakDown = () => {
        setLanguage(lang);
        try {
            localStorage.setItem('pendingAnalysis', sentence.sentence);
            localStorage.setItem('pendingAnalysisRun', '1');
        } catch { /* private mode: the analyzer opens empty */ }
        track('seo_try', { source: `${source}_listen`, own: 0, ...(side ? { lv: side } : {}) });
        router.push('/analyze');
    };

    const busy = state === 'loading';

    return (
        <>
            <span className={styles.sayIt}>
                <button type="button" className={styles.sayButton} onClick={() => playWord(false)}
                    aria-label={`Play ${text}`} data-on={state === 'normal' || undefined} disabled={busy}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
                    <span>Listen</span>
                </button>
                <button type="button" className={styles.sayButtonSlow} onClick={() => playWord(true)}
                    aria-label={`Play ${text} slowly`} data-on={state === 'slow' || undefined} disabled={busy}>
                    Slow
                </button>
                {state === 'error' && <small className={styles.sayError}>Audio didn&apos;t load</small>}
            </span>
            {next && (
                <div className={styles.sayNext} role="group" aria-label="Hear it in a sentence">
                    <span className={styles.sayNextLabel}>{upFront ? 'Hear it in a sentence' : 'Now hear it in a sentence'}</span>
                    <div className={styles.sayNextRow}>
                        <button type="button" className={styles.sayNextPlay} onClick={playSentence}
                            aria-label="Play the sentence" data-on={state === 'sentence' || undefined} disabled={busy}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
                        </button>
                        <span className={styles.sayNextText}>
                            <b lang={lang}>{sentence.sentence}</b>
                            <small>{sentence.en}</small>
                        </span>
                    </div>
                    <button type="button" className={styles.sayNextGo} onClick={breakDown}>Break it down</button>
                </div>
            )}
        </>
    );
}
