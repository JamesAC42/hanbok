'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import { useInAppBrowser, useGoogleBlocked } from '@/lib/inAppBrowser';
import EmailStart, { useKeepVariant } from '@/components/auth/EmailStart';
import { addWord } from '@/api/words';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { queuePendingSave } from '@/lib/pendingSaves';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/adlanding.module.scss';

// "Take these words with you": the page's word plus the other ways to say it
// and related words, as a ready-made flashcard deck. Signed-out visitors sign up
// in one tap and the deck is saved once the account exists (PendingSaves).
// words: [{ w, en }], first one is the page's word. title replaces the heading
// (lyric pages: the song's key words).
// With a custom title (lyric pages) the front card shows only the first sense:
// "you (informal, used to ...)" -> "you". Phrase pages are unchanged (under test).
const shortGloss = (en = '') => en.split(/\s*[(;]/)[0].split(/,\s*/).slice(0, 2).join(', ').trim() || en;

export default function DeckCard({ word, words, lang = 'ko', source = 'phrase_page', spot, title }) {
    const inApp = useInAppBrowser();
    const googleBlocked = useGoogleBlocked();
    // Same test as the Keep card under a breakdown: ask1 buttons, email1 one email box.
    const v = useKeepVariant();
    const { user } = useAuth();
    const ref = useRef(null);
    const seen = useRef(false);
    const [state, setState] = useState(null); // null | 'saving' | 'saved'

    useEffect(() => {
        const el = ref.current;
        if (!el || !('IntersectionObserver' in window)) return undefined;
        const io = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !seen.current) {
                seen.current = true;
                track('phrase_deck_view', { source, spot, signedIn: user ? 1 : 0, v });
                io.disconnect();
            }
        }, { threshold: 0.5 });
        io.observe(el);
        return () => io.disconnect();
    }, [source, spot, user, v]);

    const queue = (method) => {
        // Queue in reverse so the page's word ends up first in the list.
        [...words].reverse().forEach((x) => queuePendingSave({ ko: x.w, en: x.en, lang }));
        track('phrase_deck_click', { source, spot, method, count: words.length, v });
    };

    const saveAll = async () => {
        setState('saving');
        track('phrase_deck_click', { source, spot, method: 'signed_in', count: words.length });
        for (const x of words) {
            try {
                // eslint-disable-next-line no-await-in-loop
                const res = await addWord({ originalWord: x.w, translatedWord: x.en, originalLanguage: lang, translationLanguage: 'en' });
                if (res?.reachedLimit) break;
            } catch { /* keep going with the rest */ }
        }
        setState('saved');
    };

    return (
        <div ref={ref} className={title ? `${styles.deck} ${styles.deckSong}` : styles.deck} data-signup-card="deck">
            <div className={styles.deckStack} aria-hidden="true">
                <span className={styles.deckBack2} />
                <span className={styles.deckBack1} />
                <span className={styles.deckFront}>
                    <small>Flashcard</small>
                    <b lang={lang}>{words[0].w}</b>
                    <i>{title ? shortGloss(words[0].en) : words[0].en}</i>
                </span>
            </div>
            <h2 className={styles.deckTitle}>{title || <>Keep <span lang={lang}>{word}</span> and {words.length - 1} words like it</>}</h2>
            <p className={styles.deckText}>
                They come back as flashcards right when you&apos;re about to forget them. Free, no card needed.
            </p>
            <ul className={styles.deckWords}>
                {words.map((x) => (
                    <li key={x.w}><b lang={lang}>{x.w}</b><span>{x.en}</span></li>
                ))}
            </ul>
            {user ? (
                <button type="button" className={styles.deckButton} onClick={saveAll} disabled={state !== null}>
                    {state === 'saved' ? 'Saved to your flashcards' : state === 'saving' ? 'Saving…' : `Save all ${words.length}`}
                </button>
            ) : v === 'email1' ? (
                <div className={styles.deckEmailStart}>
                    <EmailStart onQueue={queue} source={source} count={words.length} button={`Keep all ${words.length}`}
                        google={!googleBlocked && <GoogleSignInButton text="continue_with" prompt={false} emailFallback={false} onSignIn={() => queue('google')} />} />
                </div>
            ) : (
                <>
                    <div className={styles.deckGoogle}>
                        <GoogleSignInButton text="signup_with" prompt={false} onSignIn={() => queue('google')} />
                    </div>
                    {!inApp && (<Link href={loginHref(true)} className={styles.deckEmail} data-signup="email" onClick={() => { rememberNext(); queue('email'); }}>
                        Sign up with email
                    </Link>)}
                </>
            )}
        </div>
    );
}
