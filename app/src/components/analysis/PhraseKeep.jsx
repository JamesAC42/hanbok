'use client';
import { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { queuePendingSave } from '@/lib/pendingSaves';
import { track } from '@/lib/analytics';
import PastLimitNote from '@/components/analysis/PastLimitNote';
import styles from '@/styles/components/sentenceanalyzer/analysis.module.scss';

const MAX = 8;

// 감사하다 on a 감사합니다 page is the same word: skip a Korean dictionary form
// whose stem (2+ syllables) starts the phrase.
const samePhrase = (phrase, word) => {
    if (word === phrase.ko) return true;
    if (phrase.lang !== 'ko') return false;
    const stem = word.replace(/다$/, '');
    return stem.length >= 2 && phrase.ko.includes(stem.slice(0, 2));
};

// Right under the breakdown, for a signed-out visitor who came from a phrase
// page: keep that phrase and this sentence's words as flashcards, in one tap.
// The words are queued and saved once the account exists (PendingSaves).
// phrase: { ko, en, lang, source } from lib/lastPhrase; words: the analysis's words.
export default function PhraseKeep({ phrase, words, pastLimit = false }) {
    const ref = useRef(null);
    const seen = useRef(false);

    const deck = useMemo(() => {
        const list = [{ w: phrase.ko, en: phrase.en, lang: phrase.lang, to: 'en' }];
        words.forEach((x) => {
            if (!x?.originalWord || samePhrase(phrase, x.originalWord) || list.some((d) => d.w === x.originalWord)) return;
            list.push({ w: x.originalWord, en: x.translatedWord, lang: x.originalLanguage || phrase.lang, to: x.translationLanguage || 'en' });
        });
        return list.slice(0, MAX);
    }, [phrase, words]);
    const more = deck.length - 1;

    useEffect(() => {
        const el = ref.current;
        if (!el || !('IntersectionObserver' in window)) return undefined;
        const io = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !seen.current) {
                seen.current = true;
                track('phrase_keep_view', { source: phrase.source, count: deck.length, ...(pastLimit && { pastLimit: 1 }) });
                io.disconnect();
            }
        }, { threshold: 0.5 });
        io.observe(el);
        return () => io.disconnect();
    }, [phrase.source, deck.length, pastLimit]);

    const queue = (method) => {
        [...deck].reverse().forEach((d) => queuePendingSave({ ko: d.w, en: d.en, lang: d.lang, to: d.to }));
        track('phrase_keep_click', { source: phrase.source, method, count: deck.length, ...(pastLimit && { pastLimit: 1 }) });
    };

    return (
        <section ref={ref} className={styles.phraseKeep} aria-label="Keep these words">
            <div className={styles.phraseKeepText}>
                {pastLimit && <PastLimitNote />}
                <h3>
                    Keep <b lang={phrase.lang}>{phrase.ko}</b>
                    {more > 0 ? ` and ${more} word${more === 1 ? '' : 's'} from this sentence` : ''}
                </h3>
                <p>Free account, no card. They become flashcards, and this breakdown stays in your Library.</p>
                <ul className={styles.phraseKeepWords} lang={phrase.lang}>
                    {deck.map((d, i) => <li key={d.w} className={i === 0 ? styles.phraseKeepMain : undefined}>{d.w}</li>)}
                </ul>
            </div>
            <div className={styles.phraseKeepActions}>
                <GoogleSignInButton text="signup_with" prompt={false} onSignIn={() => queue('google')} />
                <Link href={loginHref(true)} className={styles.phraseKeepEmail} onClick={() => { rememberNext(); queue('email'); }}>
                    Sign up with email
                </Link>
            </div>
        </section>
    );
}
