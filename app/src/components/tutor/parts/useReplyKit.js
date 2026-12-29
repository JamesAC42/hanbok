'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { addWord, checkSavedWords } from '@/api/words';
import { isWordOf, splitReply } from '@/lib/tutorParts';

// Every word Horang put in a word list in these replies, newest first.
export function wordsIn(replies) {
    const words = new Map();
    replies.forEach((content) => splitReply(content).forEach((p) => {
        if (p.part?.kind === 'words') p.part.items.forEach((w) => { words.delete(w.t); words.set(w.t, w); });
    }));
    return [...words.values()].reverse();
}

// What the parts in a reply need from the site: Hanbok's voices, and saving
// words to Review. `words` are the ones on screen, to know which are saved
// already. `sentence` is the one the chat is about, if any: { sentenceId, text,
// analysis }. Signed-out visitors get the voices only.
export default function useReplyKit({ language, words = [], sentence = null, canSave = true }) {
    const [playing, setPlaying] = useState(null);
    const [saved, setSaved] = useState(() => new Set());
    const [note, setNote] = useState('');
    const audio = useRef(null);
    const urls = useRef(new Map());

    useEffect(() => () => audio.current?.pause(), []);

    const play = useCallback(async (text, en) => {
        audio.current ||= new Audio();
        const player = audio.current;
        const key = `${language}:${text}`;
        setPlaying(text);
        setNote('');
        const stop = () => setPlaying((now) => (now === text ? null : now));
        try {
            if (!urls.current.has(key)) {
                const res = await fetch(`/api/word-audio?${new URLSearchParams({ word: text, language, translation: en || text })}`);
                const data = await res.json();
                if (!res.ok || !data.audioUrl) throw new Error('no audio');
                urls.current.set(key, data.audioUrl);
            }
            player.src = urls.current.get(key);
            player.onended = stop;
            await player.play();
        } catch (e) {
            stop();
            // Tapping another speaker interrupts this one; that isn't a failure.
            if (e.name !== 'AbortError') setNote("Couldn't play that just now. Try again in a moment.");
        }
    }, [language]);

    const known = words.map((w) => w.t).join('\n');
    useEffect(() => {
        if (!canSave || !known) return undefined;
        let gone = false;
        checkSavedWords(known.split('\n'), language)
            .then((d) => { if (!gone && d.savedWords?.length) setSaved((old) => new Set([...old, ...d.savedWords])); })
            .catch(() => {});
        return () => { gone = true; };
    }, [known, language, canSave]);

    // Resolves with how many were saved.
    const save = useCallback(async (list) => {
        setNote('');
        let count = 0;
        for (const w of list) {
            try {
                const res = await addWord({ originalWord: w.t, translatedWord: w.m, originalLanguage: language, translationLanguage: 'en', reading: w.r || undefined, sentenceId: isWordOf(w.t, sentence) ? sentence.sentenceId : undefined });
                if (res.reachedLimit) {
                    setNote('Your word list is full on the free plan.');
                    break;
                }
                count += 1;
                setSaved((old) => new Set([...old, w.t]));
                // The breakdown's word list and first-run card listen for this (hooks/useSavedWords)
                window.dispatchEvent(new CustomEvent('hanbok:word-saved', { detail: { word: w.t, meaning: w.m, lang: language } }));
            } catch {
                setNote(`Couldn't save ${w.t} just now. Try again in a moment.`);
                break;
            }
        }
        return count;
    }, [language, sentence]);

    return { play, playing, save: canSave ? save : null, saved, note };
}
