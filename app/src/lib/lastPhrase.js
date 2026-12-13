import { useEffect, useState } from 'react';

// The phrase page a visitor was last on (감사합니다, 先輩 ...), so the breakdown
// they start from it can offer to keep that word, not just the sentence's words.
// Only used when their last try really came from a phrase page, within a day.
const KEY = 'hanbokLastPhrase';
const TRY_KEY = 'hanbokLastTry'; // written by lib/analytics on seo_try
const MAX_AGE = 24 * 60 * 60 * 1000;

export const rememberPhrase = ({ ko, en, lang = 'ko' }) => {
    if (!ko) return;
    try { localStorage.setItem(KEY, JSON.stringify({ ko, en: en || '', lang, at: Date.now() })); } catch {}
};

// { ko, en, lang, source } when the last try came from a phrase page, else null.
export const phraseBehindTry = () => {
    try {
        const phrase = JSON.parse(localStorage.getItem(KEY) || 'null');
        const last = JSON.parse(localStorage.getItem(TRY_KEY) || 'null');
        if (!phrase?.ko || !last?.source || !/phrase_page|how_to_say/.test(last.source)) return null;
        if (Date.now() - last.at > MAX_AGE || Date.now() - phrase.at > MAX_AGE) return null;
        return { ko: phrase.ko, en: phrase.en, lang: phrase.lang, source: last.source };
    } catch {
        return null;
    }
};

// Client-side read, after mount (localStorage isn't there on the server).
export const usePhraseBehindTry = (enabled = true) => {
    const [phrase, setPhrase] = useState(null);
    useEffect(() => { if (enabled) setPhrase(phraseBehindTry()); }, [enabled]);
    return phrase;
};
