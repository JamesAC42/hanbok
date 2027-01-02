'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import useCardsToday from '@/hooks/useCardsToday';
import Mascot from '@/components/Mascot';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import { useInAppBrowser } from '@/lib/inAppBrowser';
import { loginHref, rememberNext } from '@/lib/anonSentences';
import { rememberTutorSentence } from '@/lib/tutorSentence';
import { queuePendingSave } from '@/lib/pendingSaves';
import { track } from '@/lib/analytics';
import Tiger from '@/components/Tiger';
import { Fa6SolidParagraph } from '@/components/icons/Paragraph';
import { showNextLine } from '@/lib/nextLine';
import { markStage } from '@/lib/todayLoop';
import { speakEvent } from '@/lib/speakEvents';
import { composeEvent } from '@/lib/composeEvents';
import { MaterialSymbolsEditNoteRounded } from '@/components/icons/EditNote';
import NextLine from '@/components/analysis/NextLine';
import TrialCard from '@/components/analysis/TrialCard';
import InviteCard from '@/components/analysis/InviteCard';
import PastLimitNote from '@/components/analysis/PastLimitNote';
import styles from '@/styles/components/sentenceanalyzer/nextsteps.module.scss';

const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

// The Keep box before we know who is looking (a server-drawn breakdown shows
// before the session loads) or which words they already keep: the same box
// without its buttons, so it doesn't jump when it fills in, and no sign-up
// prompt flashes at people who are signed in.
const KeepBoxPending = ({ words }) => (
    <section className={styles.keep} aria-busy="true">
        <h3 className={styles.keepTitle}>
            {words.length ? `Keep ${plural(words.length, 'new word')}` : 'Save this breakdown'}
        </h3>
        <p className={styles.keepText}>They become flashcards. Untick any you already know.</p>
        {words.length > 0 && (
            <ul className={styles.checklist}>
                {words.map(word => (
                    <li key={word.originalWord}>
                        <label className={styles.check}>
                            <input type="checkbox" checked readOnly disabled />
                            <span className={styles.checkWord}>{word.originalWord}</span>
                            <span className={styles.checkGloss}>{word.translatedWord}</span>
                        </label>
                    </li>
                ))}
            </ul>
        )}
        <span className={`${styles.keepButton} ${styles.keepButtonPending}`} aria-hidden="true">Keep</span>
    </section>
);

// The Keep step: pick the new words from this sentence and turn them into
// flashcards in one press.
const KeepBox = ({ user, words, unsavedWords, savedLoading, addingAll, saveAll, cardsToday, onKept, pastLimit = false }) => {
    const inApp = useInAppBrowser();
    const [unchecked, setUnchecked] = useState(() => new Set());
    const savedCount = words.length - unsavedWords.length;
    const chosen = useMemo(
        () => unsavedWords.filter(word => !unchecked.has(word.originalWord)),
        [unsavedWords, unchecked]
    );

    const toggle = (word) => setUnchecked(prev => {
        const next = new Set(prev);
        if (next.has(word.originalWord)) next.delete(word.originalWord);
        else next.add(word.originalWord);
        return next;
    });

    const keep = async () => {
        const count = chosen.length;
        await saveAll(chosen);
        markStage('keep');
        onKept(count);
    };

    if (!user) {
        // Signing up from here keeps the ticked words: they're queued now and
        // saved once the account exists (components/PendingSaves).
        const queue = (method) => {
            chosen.forEach((w) => queuePendingSave({ ko: w.originalWord, en: w.translatedWord, lang: w.originalLanguage || 'ko', to: w.translationLanguage || 'en' }));
            track('anon_keep_click', { method, count: chosen.length, ...(pastLimit && { pastLimit: 1 }) });
        };
        return (
            <section className={styles.keep} data-signup-card="keep">
                {pastLimit && <PastLimitNote />}
                <h3 className={styles.keepTitle}>
                    {words.length ? `Keep ${plural(words.length, 'new word')}` : 'Save this breakdown'}
                </h3>
                <p className={styles.keepText}>
                    Sign up free and the words you tick become flashcards, and this sentence stays in your Library. No card needed.
                </p>
                {words.length > 0 && (
                    <ul className={styles.checklist}>
                        {words.map(word => (
                            <li key={word.originalWord}>
                                <label className={styles.check}>
                                    <input type="checkbox" checked={!unchecked.has(word.originalWord)} onChange={() => toggle(word)} />
                                    <span className={styles.checkWord}>{word.originalWord}</span>
                                    <span className={styles.checkGloss}>{word.translatedWord}</span>
                                </label>
                            </li>
                        ))}
                    </ul>
                )}
                <div className={styles.keepGoogle}>
                    <GoogleSignInButton text="signup_with" onSignIn={() => queue('google')} />
                </div>
                {!inApp && (<Link href={loginHref(true)} className={styles.keepEmail} data-signup="email" onClick={() => { rememberNext(); queue('email'); }}>Sign up with email</Link>)}
            </section>
        );
    }

    if (savedLoading) return <KeepBoxPending words={words} />;

    if (unsavedWords.length === 0) {
        return (
            <section className={`${styles.keep} ${styles.keepDone}`}>
                <h3 className={styles.keepTitle}>All {plural(words.length, 'word')} kept</h3>
                <p className={styles.keepText}>
                    Every word in this sentence is in your flashcards.
                    {cardsToday ? ` ${plural(cardsToday, 'card is', 'cards are')} ready for review today.` : ''}
                </p>
                <Link href="/cards" className={styles.reviewButton}>
                    {cardsToday ? `Review ${plural(cardsToday, 'card')}` : 'Open flashcards'}
                </Link>
            </section>
        );
    }

    return (
        <section className={styles.keep}>
            <h3 className={styles.keepTitle}>
                Keep {plural(unsavedWords.length, 'new word')}
            </h3>
            <p className={styles.keepText}>
                {savedCount > 0
                    ? `${savedCount} ${savedCount === 1 ? 'is' : 'are'} already in your flashcards. Untick any you already know.`
                    : 'They become flashcards. Untick any you already know.'}
            </p>
            <ul className={styles.checklist}>
                {unsavedWords.map(word => (
                    <li key={word.originalWord}>
                        <label className={styles.check}>
                            <input
                                type="checkbox"
                                checked={!unchecked.has(word.originalWord)}
                                onChange={() => toggle(word)}
                                disabled={addingAll}
                            />
                            <span className={styles.checkWord}>{word.originalWord}</span>
                            <span className={styles.checkGloss}>{word.translatedWord}</span>
                        </label>
                    </li>
                ))}
            </ul>
            <button
                type="button"
                className={styles.keepButton}
                onClick={keep}
                disabled={addingAll || chosen.length === 0}
            >
                {addingAll ? 'Keeping…' : chosen.length === 0 ? 'Pick a word to keep' : `Keep ${plural(chosen.length, 'word')}`}
            </button>
        </section>
    );
};

const NextSteps = ({ sentenceId, words, unsavedWords, savedLoading, addingAll, saveAll, className = '', compact = false, showParagraphLink = true, askNext = false, language, hideAnonKeep = false, pastLimit = false }) => {
    const { user, loading } = useAuth();
    const savedCount = words.length - unsavedWords.length;
    // Refetch after saving words, since new cards change today's count.
    const cardsToday = useCardsToday(!!user && !addingAll, savedCount);
    const [toast, setToast] = useState(null);
    // Split test: one box for the next sentence, in place of the three practice links
    const nextLine = askNext && !loading && showNextLine(user);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 2800);
        return () => clearTimeout(timer);
    }, [toast]);

    return (
        <section className={`${styles.nextSteps} ${compact ? styles.compact : ''} ${className}`} aria-label="Next steps">
            {!compact && (
                <div className={styles.railHead}>
                    <Mascot pose="point" size={88} />
                    <p className={styles.bubble}>
                        Tap any word to see what it means and how it is built.
                    </p>
                </div>
            )}

            {loading ? <KeepBoxPending words={words} /> : !(hideAnonKeep && !user) && <KeepBox
                user={user}
                words={words}
                unsavedWords={unsavedWords}
                savedLoading={savedLoading}
                addingAll={addingAll}
                saveAll={saveAll}
                cardsToday={cardsToday}
                pastLimit={pastLimit}
                onKept={(count) => count && setToast(`${plural(count, 'word')} added to your flashcards!`)}
            />}

            {nextLine && <NextLine language={language} where={compact ? 'inline' : 'sidebar'} />}

            <InviteCard
                sentence={sentenceId}
                language={words[0]?.originalLanguage}
                saving={addingAll}
                where={compact ? 'inline' : 'sidebar'}
            />
            <TrialCard where={compact ? 'inline' : 'sidebar'} />

            {sentenceId && (
                <Link href="/tutor" className={styles.alt} onClick={() => rememberTutorSentence(sentenceId)}>
                    <Tiger size={compact ? 40 : 48} />
                    <span>
                        <b>Ask Horangi about this sentence</b>
                        <small>Why is it built this way? How else could I say it?</small>
                    </span>
                </Link>
            )}
            {!nextLine && (
                <>
                    <Link href="/compose?from=analysis" className={`${styles.alt} ${styles.altCompose}`} onClick={() => composeEvent('promo_click', { where: 'analysis' })}>
                        <span className={`${styles.altIcon} ${styles.altIconCompose}`}><MaterialSymbolsEditNoteRounded /></span>
                        <span>
                            <b>Now write one yourself</b>
                            <small>Compose gives you a sentence to translate, grades what you write and shows each fix.</small>
                        </span>
                    </Link>
                    <Link href="/speak?from=analysis" className={`${styles.alt} ${styles.altSpeak}`} onClick={() => speakEvent('promo_click', { where: 'analysis' })}>
                        <span className={styles.altFace} aria-hidden="true"><img src="/images/speak/sora/happy.webp" alt="" /></span>
                        <span>
                            <b>Say it out loud with Sora and Horang</b>
                            <small>Practice real conversations by voice, like ordering coffee. Free to try.</small>
                        </span>
                    </Link>
                    {showParagraphLink && (
                        <Link href="/extended-text" className={styles.alt}>
                            <span className={styles.altIcon}><Fa6SolidParagraph /></span>
                            <span>
                                <b>Read a whole paragraph</b>
                                <small>Paste the text around this sentence to read it in context.</small>
                            </span>
                        </Link>
                    )}
                </>
            )}

            {toast && <div className={styles.toast} role="status">{toast}</div>}
        </section>
    );
};

export default NextSteps;
