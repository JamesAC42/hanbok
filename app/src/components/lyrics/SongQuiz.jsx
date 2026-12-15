'use client';
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Tiger from '@/components/Tiger';
import Confetti from '@/components/celebrate/Confetti';
import { useAuth } from '@/contexts/AuthContext';
import { usePopup } from '@/contexts/PopupContext';
import { addWord } from '@/api/words';
import { queuePendingSave } from '@/lib/pendingSaves';
import { buildSongQuiz, GAP } from '@/lib/songQuiz';
import { track } from '@/lib/analytics';
import styles from '@/styles/components/songquiz.module.scss';

// Five quick questions from the song's key words, "what does this word mean?"
// and "fill the gap in this line", then the words you missed with one button to
// save them all. Signed-out
// visitors get the sign-up popup there and the words wait in this browser
// (lib/pendingSaves) until the account exists. Free for everyone.
const SongQuiz = ({ words, lang = 'ko', lyricId = '', title = '', id = 'song-quiz' }) => {
    const { user } = useAuth();
    const { showLoginRequiredPopup } = usePopup();
    const [round, setRound] = useState(0);
    const [index, setIndex] = useState(0);
    const [picked, setPicked] = useState(null);
    const [answers, setAnswers] = useState([]);
    const [save, setSave] = useState(null); // null | 'saving' | 'saved' | 'waiting' | 'full'
    const started = useRef(false);

    const questions = useMemo(
        () => buildSongQuiz(words, { seed: `${lyricId}:${round}` }),
        [words, lyricId, round],
    );
    if (questions.length < 3) return null;

    const total = questions.length;
    const done = index >= total;
    const q = questions[index];
    const score = answers.filter((a) => a.right).length;
    const missed = answers.filter((a) => !a.right);
    const toSave = missed.length ? missed : answers;

    const pick = (i) => {
        if (picked !== null) return;
        if (!started.current) {
            started.current = true;
            track('song_quiz_start', { lang });
        }
        const right = i === q.answer;
        setPicked(i);
        setAnswers((list) => [...list, { ko: q.ko, rom: q.rom, en: q.en, right, said: q.choices[i], type: q.type }]);
    };

    const next = () => {
        setPicked(null);
        const after = index + 1;
        setIndex(after);
        if (after >= total) {
            track('song_quiz_done', { score: answers.filter((a) => a.right).length, total, gaps: questions.filter((x) => x.type === 'gap').length, signedIn: user ? 1 : 0, lang });
        }
    };

    const again = () => {
        setRound((r) => r + 1);
        setIndex(0);
        setPicked(null);
        setAnswers([]);
        setSave(null);
    };

    const saveWords = async () => {
        // source makes a sign-up within a day carry fromTry: 'lyrics_quiz' (lib/analytics).
        track('song_quiz_save', { source: 'lyrics_quiz', count: toSave.length, signedIn: user ? 1 : 0, lang });
        if (!user) {
            [...toSave].reverse().forEach((w) => queuePendingSave({ ko: w.ko, en: w.en, lang }));
            track('seo_save_click', { page: window.location.pathname, spot: 'song_quiz' });
            setSave('waiting');
            showLoginRequiredPopup('save-word', toSave.length === 1 ? { word: toSave[0].ko } : { count: toSave.length });
            return;
        }
        setSave('saving');
        let full = false;
        for (const w of toSave) {
            try {
                const res = await addWord({ originalWord: w.ko, translatedWord: w.en, originalLanguage: lang, translationLanguage: 'en' });
                if (res?.reachedLimit) { full = true; break; }
            } catch { /* keep going with the rest */ }
        }
        setSave(full ? 'full' : 'saved');
    };

    if (done) {
        const perfect = score === total;
        return (
            <section id={id} className={`${styles.quiz} ${styles.done}`} aria-labelledby="song-quiz-title" aria-live="polite">
                {perfect && <Confetti />}
                <div className={styles.head}>
                    <Tiger pose={perfect ? 'celebrate' : 'teach'} size={72} />
                    <div>
                        <p className={styles.label}>Song quiz</p>
                        <h2 id="song-quiz-title" className={styles.title}>{score} of {total} right</h2>
                    </div>
                </div>
                <p className={styles.dek}>
                    {perfect
                        ? `You know every key word in “${title}”. Save them so they stay that way.`
                        : `Here ${missed.length === 1 ? 'is the word' : `are the ${missed.length} words`} to review. Save ${missed.length === 1 ? 'it' : 'them'} and Hanbok brings ${missed.length === 1 ? 'it' : 'them'} back in short reviews.`}
                </p>

                <ul className={styles.review}>
                    {toSave.map((w) => (
                        <li key={w.ko} className={`${styles.reviewItem} ${w.right ? styles.reviewRight : ''}`}>
                            <p className={styles.reviewWord}>
                                <span lang={lang}>{w.ko}</span>
                                {w.rom && <span className={styles.reviewRom}>{w.rom}</span>}
                            </p>
                            <p className={styles.reviewMeaning}>{w.en}</p>
                            {!w.right && <p className={styles.reviewSaid}>You picked: {w.said}</p>}
                        </li>
                    ))}
                </ul>

                <div className={styles.actions}>
                    {save === 'saved' ? (
                        <p className={styles.saved}>Saved to your flashcards. <Link href="/cards">Review them now</Link></p>
                    ) : save === 'full' ? (
                        <p className={styles.saved}>Your free deck is full. <Link href="/pricing">See plans</Link></p>
                    ) : (
                        <button type="button" className={styles.saveButton} onClick={saveWords} disabled={save === 'saving'}>
                            {save === 'saving'
                                ? 'Saving...'
                                : `Save ${toSave.length === 1 ? 'this word' : `these ${toSave.length} words`}`}
                        </button>
                    )}
                    <button type="button" className={styles.againButton} onClick={again}>Try again</button>
                </div>
                {save === 'waiting' && !user && (
                    <p className={styles.waiting}>They&rsquo;re held in this browser and land in your flashcards when you sign up.</p>
                )}
            </section>
        );
    }

    return (
        <section id={id} className={styles.quiz} aria-labelledby="song-quiz-title" aria-live="polite">
            <div className={styles.head}>
                <Tiger pose="think" size={64} />
                <div>
                    <p className={styles.label}>Song quiz · {index + 1} of {total}</p>
                    <h2 id="song-quiz-title" className={styles.title}>How many words from this song do you know?</h2>
                </div>
            </div>
            <div className={styles.bar}><i style={{ width: `${(index / total) * 100}%` }} /></div>

            {q.type === 'gap' ? (
                <>
                    <p className={styles.ask}>Fill the gap in the lyrics</p>
                    <p className={styles.gapLine} lang={lang}>
                        {q.line.split(GAP).map((part, i, all) => (
                            <span key={i}>
                                {part}
                                {i < all.length - 1 && (
                                    <span className={`${styles.gap} ${picked !== null ? styles.gapFilled : ''}`}>
                                        {picked !== null ? q.choices[q.answer] : ''}
                                    </span>
                                )}
                            </span>
                        ))}
                    </p>
                    {q.lineEn && <p className={styles.gapEn}>{q.lineEn}</p>}
                </>
            ) : (
                <>
                    <p className={styles.prompt}>
                        <span className={styles.word} lang={lang}>{q.ko}</span>
                        {q.rom && <span className={styles.rom}>{q.rom}</span>}
                    </p>
                    <p className={styles.ask}>What does it mean?</p>
                </>
            )}

            <div className={styles.choices}>
                {q.choices.map((c, i) => {
                    const state = picked === null ? '' : i === q.answer ? styles.right : i === picked ? styles.wrong : styles.dim;
                    return (
                        <button key={`${round}-${index}-${i}`} type="button" className={`${styles.choice} ${q.type === 'gap' ? styles.choiceKo : ''} ${state}`} onClick={() => pick(i)} lang={q.type === 'gap' ? lang : undefined}>
                            {c}
                        </button>
                    );
                })}
            </div>

            {picked !== null && (
                <div className={`${styles.feedback} ${picked === q.answer ? styles.right : styles.wrong}`}>
                    <p>
                        <strong>{picked === q.answer ? 'Right!' : 'Not quite.'}</strong>{' '}
                        {q.type === 'gap'
                            ? (q.choices[q.answer] === q.ko
                                ? <>The song says <span lang={lang}>{q.ko}</span>, &ldquo;{q.en}&rdquo;.</>
                                : <>The song says <span lang={lang}>{q.choices[q.answer]}</span>, from <span lang={lang}>{q.ko}</span> &ldquo;{q.en}&rdquo;.</>)
                            : <><span lang={lang}>{q.ko}</span> means &ldquo;{q.en}&rdquo;.</>}
                    </p>
                    <button type="button" className={styles.nextButton} onClick={next}>
                        {index + 1 < total ? 'Next' : 'See my score'}
                    </button>
                </div>
            )}
        </section>
    );
};

export default SongQuiz;
