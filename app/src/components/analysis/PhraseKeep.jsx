'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import { useInAppBrowser, useGoogleBlocked } from '@/lib/inAppBrowser';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { queuePendingSave } from '@/lib/pendingSaves';
import { track, getAttribution } from '@/lib/analytics';
import { useAuth } from '@/contexts/AuthContext';
import { markNewSignup } from '@/lib/firstBreakdown';
import getFontClass from '@/lib/fontClass';
import PastLimitNote from '@/components/analysis/PastLimitNote';
import styles from '@/styles/components/sentenceanalyzer/analysis.module.scss';

const MAX = 8;
const QUIZ_MAX = 5;

// 감사하다 on a 감사합니다 page is the same word: skip a Korean dictionary form
// whose stem (2+ syllables) starts the phrase.
const samePhrase = (phrase, word) => {
    if (!phrase) return false;
    if (word === phrase.ko) return true;
    if (phrase.lang !== 'ko') return false;
    const stem = word.replace(/다$/, '');
    return stem.length >= 2 && phrase.ko.includes(stem.slice(0, 2));
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Dec 18 test, 50/50 per visitor: ask1 = Google button + "Sign up with email"
// link; email1 = one email box that makes the account right there (no password,
// server/controllers/auth/startEmail.js), Google under it. ?keep= forces one.
const KEEP_VARIANTS = ['ask1', 'email1'];
const KEEP_KEY = 'hanbokKeepVariant';
const useKeepVariant = () => {
    const [v, setV] = useState('ask1');
    useEffect(() => {
        try {
            const want = new URLSearchParams(window.location.search).get('keep');
            if (KEEP_VARIANTS.includes(want)) { setV(want); return; }
            let kept = localStorage.getItem(KEEP_KEY);
            if (!KEEP_VARIANTS.includes(kept)) {
                kept = KEEP_VARIANTS[Math.floor(Math.random() * KEEP_VARIANTS.length)];
                localStorage.setItem(KEEP_KEY, kept);
            }
            setV(kept);
        } catch { /* private mode: the control */ }
    }, []);
    return v;
};

// email1: the account is made from the email alone and they're signed in, so
// PendingSaves turns the queued words into flashcards straight away.
function EmailKeep({ onQueue, google, source, count }) {
    const { fetchSession } = useAuth();
    const [email, setEmail] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null); // { message, signIn }

    const submit = async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError(null);
        onQueue('emailStart');
        try {
            const res = await fetch('/api/email-start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ email: email.trim(), attribution: getAttribution() }),
            });
            const data = await res.json().catch(() => ({}));
            if (data.success) {
                track('signup', { method: 'emailLink', v: 'email1', source, count });
                markNewSignup();
                await fetchSession?.();
                return;
            }
            track('keep_email_error', { exists: data.exists ? 1 : 0 });
            setError({ message: data.message || 'Something went wrong. Please try again.', signIn: !!data.exists });
        } catch {
            setError({ message: 'Something went wrong. Please try again.' });
        }
        setBusy(false);
    };

    return (
        <div className={styles.keepEmailForm}>
            <form onSubmit={submit} data-signup="email-box">
                <input
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    placeholder="Your email"
                    aria-label="Your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
                <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Keep my words'}</button>
            </form>
            {error && (
                <p className={styles.keepEmailError} role="alert">
                    {error.message}{' '}
                    {error.signIn && <Link href={loginHref(true)} onClick={() => rememberNext()}>Sign in</Link>}
                </p>
            )}
            <p className={styles.keepEmailNote}>No password needed. We&apos;ll send one email to confirm it&apos;s you.</p>
            {google && <div className={styles.keepEmailOr}><span>or</span>{google}</div>}
        </div>
    );
}

// Right under the breakdown, for a signed-out visitor. A bare "sign up to keep
// these words" ask got 1 click in 26 views (Dec 13-16), so the card now opens
// with a short self-test on the sentence's words: a few taps of "knew it" /
// "missed it", then the ask, with their score and the words they missed.
// Signing up keeps the words as flashcards (queued now, saved once the account
// exists: PendingSaves).
// phrase: { ko, en, lang, source } from lib/lastPhrase when they came from a
// phrase page, else null; words: the analysis's words.
export default function PhraseKeep({ phrase = null, words, language = 'ko', pastLimit = false }) {
    const inApp = useInAppBrowser();
    // Google works in Android in-app browsers but not iPhone ones (lib/inAppBrowser).
    const googleBlocked = useGoogleBlocked();
    const v = useKeepVariant();
    const ref = useRef(null);
    const seen = useRef(false);
    const [stage, setStage] = useState('intro'); // intro | quiz | done
    const [index, setIndex] = useState(0);
    const [shown, setShown] = useState(false);
    const [missed, setMissed] = useState(() => new Set());
    const [quizzed, setQuizzed] = useState(0);
    const source = phrase?.source || 'breakdown';

    const deck = useMemo(() => {
        const list = phrase ? [{ w: phrase.ko, en: phrase.en, lang: phrase.lang, to: 'en' }] : [];
        words.forEach((x) => {
            if (!x?.originalWord || !x?.translatedWord || samePhrase(phrase, x.originalWord) || list.some((d) => d.w === x.originalWord)) return;
            list.push({ w: x.originalWord, en: x.translatedWord, lang: x.originalLanguage || phrase?.lang || language, to: x.translationLanguage || 'en' });
        });
        return list.slice(0, MAX);
    }, [phrase, words, language]);
    const quiz = deck.slice(0, QUIZ_MAX);
    const lang = phrase?.lang || deck[0]?.lang || language;
    const font = getFontClass(lang);

    useEffect(() => {
        const el = ref.current;
        if (!el || !('IntersectionObserver' in window)) return undefined;
        const io = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !seen.current) {
                seen.current = true;
                track('phrase_keep_view', { source, count: deck.length, v, ...(pastLimit && { pastLimit: 1 }) });
                io.disconnect();
            }
        }, { threshold: 0.5 });
        io.observe(el);
        return () => io.disconnect();
    }, [source, deck.length, pastLimit, v]);

    if (deck.length === 0) return null;

    const start = () => {
        setStage('quiz');
        setIndex(0);
        setShown(false);
        setMissed(new Set());
        track('keep_quiz_start', { source, count: quiz.length, v });
    };

    const skip = () => {
        track('keep_quiz_skip', { source, at: stage === 'quiz' ? index : -1 });
        setQuizzed(stage === 'quiz' ? index : 0);
        setStage('done');
    };

    const answer = (knew) => {
        const word = quiz[index].w;
        const nextMissed = new Set(missed);
        if (!knew) nextMissed.add(word);
        setMissed(nextMissed);
        if (index + 1 >= quiz.length) {
            setQuizzed(quiz.length);
            track('keep_quiz_done', { source, total: quiz.length, missed: nextMissed.size });
            setStage('done');
            return;
        }
        setIndex(index + 1);
        setShown(false);
    };

    // Missed words are queued last, which puts them at the top of the pending list.
    const queue = (method) => {
        const ordered = [...deck.filter((d) => !missed.has(d.w)), ...deck.filter((d) => missed.has(d.w))];
        ordered.forEach((d) => queuePendingSave({ ko: d.w, en: d.en, lang: d.lang, to: d.to }));
        track('phrase_keep_click', { source, method, count: deck.length, v, quizzed, missed: missed.size, ...(pastLimit && { pastLimit: 1 }) });
    };

    const known = quizzed - missed.size;

    if (stage === 'quiz') {
        const card = quiz[index];
        return (
            <section ref={ref} className={`${styles.phraseKeep} ${styles.keepQuiz}`} aria-label="Quick check on this sentence's words">
                <div className={styles.keepQuizTop}>
                    <span>Do you know it?</span>
                    <span className={styles.keepQuizDots} aria-label={`Word ${index + 1} of ${quiz.length}`}>
                        {quiz.map((d, i) => (
                            <i key={d.w} className={i < index ? (missed.has(d.w) ? styles.dotMissed : styles.dotKnown) : i === index ? styles.dotNow : undefined} />
                        ))}
                    </span>
                </div>
                <button
                    type="button"
                    className={`${styles.keepQuizCard} ${shown ? styles.keepQuizShown : ''}`}
                    onClick={() => setShown(true)}
                    aria-live="polite"
                >
                    <span className={`${styles.keepQuizWord} ${font}`} lang={card.lang}>{card.w}</span>
                    <span className={styles.keepQuizMeaning}>{shown ? card.en : 'Tap to see the meaning'}</span>
                </button>
                {shown ? (
                    <div className={styles.keepQuizAnswers}>
                        <button type="button" className={styles.keepQuizMiss} onClick={() => answer(false)}>Missed it</button>
                        <button type="button" className={styles.keepQuizKnew} onClick={() => answer(true)}>Knew it</button>
                    </div>
                ) : (
                    <div className={styles.keepQuizAnswers}>
                        <button type="button" className={styles.keepQuizReveal} onClick={() => setShown(true)}>Show meaning</button>
                    </div>
                )}
                <button type="button" className={styles.keepQuizSkip} onClick={skip}>Skip, just keep them</button>
            </section>
        );
    }

    if (stage === 'done') {
        const missedList = deck.filter((d) => missed.has(d.w));
        return (
            <section ref={ref} className={styles.phraseKeep} aria-label="Keep these words" data-signup-card="phrase-keep">
                <div className={styles.phraseKeepText}>
                    {pastLimit && <PastLimitNote />}
                    <h3>
                        {quizzed > 0
                            ? missed.size > 0
                                ? `You knew ${known} of ${quizzed}. Keep the ${plural(missed.size, 'word')} you missed`
                                : `All ${quizzed} right. Keep them so they stick`
                            : `Keep ${plural(deck.length, 'word')} from this sentence`}
                    </h3>
                    <p>
                        {missed.size > 0
                            ? `Free account, no card. All ${deck.length} words become flashcards, and this breakdown stays in your Library.`
                            : 'Free account, no card. They become flashcards, and this breakdown stays in your Library.'}
                    </p>
                    <ul className={styles.phraseKeepWords} lang={lang}>
                        {(missedList.length ? missedList : deck).map((d) => (
                            <li key={d.w} className={missed.has(d.w) ? styles.phraseKeepMissed : undefined}>
                                {d.w}{missed.has(d.w) && <small lang="en">{d.en}</small>}
                            </li>
                        ))}
                        {missedList.length > 0 && deck.length > missedList.length && (
                            <li className={styles.phraseKeepMore} lang="en">+{deck.length - missedList.length} more</li>
                        )}
                    </ul>
                </div>
                <div className={styles.phraseKeepActions}>
                    {v === 'email1' ? (
                        <EmailKeep onQueue={queue} source={source} count={deck.length}
                            google={!googleBlocked && <GoogleSignInButton text="continue_with" prompt={false} emailFallback={false} onSignIn={() => queue('google')} />} />
                    ) : (<>
                        <GoogleSignInButton text="signup_with" prompt={false} onSignIn={() => queue('google')} />
                        {!inApp && (<Link href={loginHref(true)} className={styles.phraseKeepEmail} data-signup="email" onClick={() => { rememberNext(); queue('email'); }}>
                            Sign up with email
                        </Link>)}
                    </>)}
                </div>
            </section>
        );
    }

    // First view: the sign-up buttons right away, as before Dec 17 (the
    // quiz-first version got 0 taps in 13 views), with the self-test offered
    // as the second option. The Google button also brings up One Tap here,
    // like the side column's Keep box did, except after a phrase-page try.
    return (
        <section ref={ref} className={styles.phraseKeep} aria-label="Keep these words" data-signup-card="phrase-keep">
            <div className={styles.phraseKeepText}>
                {pastLimit && <PastLimitNote />}
                <h3>
                    {phrase
                        ? <>Keep <b lang={phrase.lang}>{phrase.ko}</b>{deck.length > 1 ? ` and ${plural(deck.length - 1, 'word')} from this sentence` : ''}</>
                        : `Keep ${plural(deck.length, 'word')} from this sentence`}
                </h3>
                <p>{v === 'email1'
                    ? 'Just your email: no password, no card. They become flashcards, and this breakdown stays in your Library.'
                    : 'Free account, no card. They become flashcards, and this breakdown stays in your Library.'}</p>
                <ul className={styles.phraseKeepWords} lang={lang}>
                    {deck.map((d, i) => <li key={d.w} className={phrase && i === 0 ? styles.phraseKeepMain : undefined}>{d.w}</li>)}
                </ul>
            </div>
            <div className={styles.phraseKeepActions}>
                {v === 'email1' ? (
                    <EmailKeep onQueue={queue} source={source} count={deck.length}
                        google={!googleBlocked && <GoogleSignInButton text="continue_with" prompt={!phrase} emailFallback={false} onSignIn={() => queue('google')} />} />
                ) : (<>
                    <GoogleSignInButton text="signup_with" prompt={!phrase} onSignIn={() => queue('google')} />
                    {!inApp && (<Link href={loginHref(true)} className={styles.phraseKeepEmail} data-signup="email" onClick={() => { rememberNext(); queue('email'); }}>
                        Sign up with email
                    </Link>)}
                </>)}
                <button type="button" className={styles.keepQuizSkip} onClick={start}>Or test yourself first (20 sec)</button>
            </div>
        </section>
    );
}
