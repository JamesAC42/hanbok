'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { addWord } from '@/api/words';
import { track } from '@/lib/analytics';
import getFontClass from '@/lib/fontClass';
import { starterLanguage, starterWords } from '@/lib/starterWords';
import styles from '@/styles/pages/reviewempty.module.scss';
import study from '@/styles/components/study.module.scss';

// What the Review page shows before the learner has saved anything:
// one clear way in (analyze, or add starter words), a card they can actually
// flip and grade, and how saved words come back over time.

const NEXT = { again: 'Missed it: you will see it again in a minute', good: 'Got it: it will wait longer next time' };

function PreviewCard({ words, lang }) {
    const [i, setI] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const [note, setNote] = useState(null);
    const done = i >= words.length;
    const card = words[Math.min(i, words.length - 1)];
    const font = getFontClass(lang);

    const flip = () => {
        if (flipped || done) return;
        setFlipped(true);
        if (i === 0) track('review_demo_flip', { language: lang });
    };

    const grade = (rating) => {
        setNote({ rating, text: NEXT[rating] });
        setFlipped(false);
        // Swap the word once the card has turned back over.
        setTimeout(() => {
            setI((n) => {
                const next = n + 1;
                if (next >= words.length) {
                    track('review_demo_done', { language: lang });
                }
                return next;
            });
        }, 280);
    };

    useEffect(() => {
        if (!note) return;
        const t = setTimeout(() => setNote(null), 1600);
        return () => clearTimeout(t);
    }, [note]);

    const pct = Math.round((Math.min(i, words.length) / words.length) * 100);

    return (
        <div className={styles.demo}>
            <div className={styles.demoHead}>
                <div className={study.prog} role="progressbar" aria-label="Preview progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                    <i style={{ width: `${Math.max(pct, 3)}%` }} />
                </div>
                <span className={study.left}>{done ? 'Done' : `${words.length - i} left`}</span>
            </div>

            {done ? (
                <div className={styles.demoDone}>
                    <img src="/images/topics/celebrate.webp" alt="" width="160" height="125" />
                    <h3>That was a review</h3>
                    <p>A real one works the same way, with the words you saved. Most days it takes two or three minutes.</p>
                    <button type="button" className={styles.linkButton} onClick={() => { setI(0); setFlipped(false); }}>
                        Try it again
                    </button>
                </div>
            ) : (
                <>
                    <div className={`${study.cardOuter} ${styles.demoCardOuter}`}>
                        <div
                            className={`${study.flip} ${styles.demoFlip} ${flipped ? study.flipped : ''}`}
                            onClick={flip}
                            role="button"
                            tabIndex={0}
                            aria-label={flipped ? `${card.w}: ${card.m}` : `Card: ${card.w}. Tap to see the meaning.`}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } }}
                        >
                            <div className={`${study.face} ${study.front}`} aria-hidden={flipped}>
                                <span className={study.faceLabel}>What does this mean?</span>
                                <p className={`${study.bigWord} ${styles.demoWord} ${font}`} lang={lang}>{card.w}</p>
                                <span className={study.tapHint}>Tap the card</span>
                            </div>
                            <div className={`${study.face} ${study.back} ${styles.demoBack}`} aria-hidden={!flipped}>
                                <p className={`${study.smallWord} ${font}`} lang={lang}>
                                    {card.w}{card.r ? <span className={styles.reading}> {card.r}</span> : null}
                                </p>
                                <p className={study.answerText} lang="en">{card.m}</p>
                                {card.ex && (
                                    <div className={styles.demoSource}>
                                        <span className={styles.sourceLabel}>Where you saved it</span>
                                        <p className={font} lang={lang}>{card.ex}</p>
                                        <p className={styles.sourceMeaning}>{card.exM}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className={styles.demoControls}>
                        {flipped ? (
                            <div className={study.grade}>
                                <button type="button" className={`${study.gradeButton} ${study.g_again}`} onClick={() => grade('again')}>Missed it</button>
                                <button type="button" className={`${study.gradeButton} ${study.g_good}`} onClick={() => grade('good')}>Got it</button>
                            </div>
                        ) : (
                            <button type="button" className={study.showAnswerButton} onClick={flip}>Show answer</button>
                        )}
                    </div>
                </>
            )}
            <p className={`${styles.demoNote} ${note ? styles.demoNoteOn : ''}`} aria-live="polite">
                {note ? note.text : ' '}
            </p>
        </div>
    );
}

function WordRowDemo({ word, lang }) {
    const [added, setAdded] = useState(false);
    return (
        <div className={styles.miniRow}>
            <span className={`${styles.miniWord} ${getFontClass(lang)}`} lang={lang}>{word.w}</span>
            <span className={styles.miniMeaning}>{word.m}</span>
            <button
                type="button"
                className={`${styles.miniAdd} ${added ? styles.miniAdded : ''}`}
                onClick={() => setAdded((a) => !a)}
                aria-pressed={added}
            >
                {added ? 'Added' : '+ Add'}
            </button>
        </div>
    );
}

const GAPS = ['Later today', 'Tomorrow', 'Next week', 'Next month'];

export default function EmptyReview({ onWordsAdded }) {
    const { user } = useAuth();
    const { language, supportedAnalysisLanguages } = useLanguage();
    const lang = starterLanguage(language);
    const words = starterWords(lang);
    const rawName = supportedAnalysisLanguages?.[lang] || 'korean';
    const langName = rawName.replace(/\b\w/g, (c) => c.toUpperCase());
    const [adding, setAdding] = useState(false);
    const [problem, setProblem] = useState(null);
    const free = user && !user.tier;

    useEffect(() => { track('review_empty_view', { language: lang }); }, [lang]);

    const addStarter = async () => {
        if (adding) return;
        setAdding(true);
        setProblem(null);
        track('review_starter_click', { language: lang });
        let added = 0;
        for (const word of words) {
            try {
                const res = await addWord({
                    originalWord: word.w,
                    translatedWord: word.m,
                    originalLanguage: lang,
                    translationLanguage: 'en',
                    reading: word.r,
                });
                if (res?.reachedLimit) { setProblem('You have used all your free word saves.'); break; }
                if (res?.success) added += 1;
            } catch (e) {
                // "Word already saved" and the like: keep going with the rest.
            }
        }
        track('review_starter_added', { language: lang, added });
        if (added > 0) {
            onWordsAdded?.();
        } else {
            setProblem((p) => p || 'Those words could not be added. Try again in a moment.');
            setAdding(false);
        }
    };

    return (
        <div className={styles.wrap}>
            <section className={styles.hero}>
                <div className={styles.heroText}>
                    <span className={styles.kicker}>Your deck is empty</span>
                    <h2>Words you save come back here, right before you'd forget them</h2>
                    <p>
                        Analyze a sentence and tap Add on any word. Each card keeps the sentence you found it in,
                        so you review words the way you met them.
                    </p>
                    <div className={styles.actions}>
                        <Link href="/analyze" className={styles.primary} onClick={() => track('review_empty_analyze', { language: lang })}>
                            Analyze a sentence
                        </Link>
                        <button type="button" className={styles.secondary} onClick={addStarter} disabled={adding}>
                            {adding ? 'Adding words…' : `Add 8 starter words`}
                        </button>
                    </div>
                    <p className={styles.fine}>
                        {problem || (
                            <>Starter words are everyday {langName} like {words[3].w} and {words[0].w}.{free ? ' They count toward your free saves.' : ''}</>
                        )}
                    </p>
                </div>
                <img className={styles.heroArt} src="/images/topics/cards.webp" alt="" width="320" height="250" />
            </section>

            <div className={styles.grid}>
                <section className={styles.panel}>
                    <h3 className={styles.panelTitle}>Try a card</h3>
                    <p className={styles.panelSub}>Three {langName} words. Nothing gets saved.</p>
                    <PreviewCard words={words.slice(0, 3)} lang={lang} />
                </section>

                <section className={styles.steps}>
                    <h3 className={styles.panelTitle}>How words get here</h3>
                    <ol className={styles.stepList}>
                        <li className={styles.step}>
                            <img src="/images/topics/rv-read.webp" alt="" width="128" height="100" />
                            <div>
                                <h4>Analyze something you're reading</h4>
                                <p>A line from a show, a song, a text from a friend.</p>
                            </div>
                        </li>
                        <li className={styles.step}>
                            <img src="/images/topics/rv-add.webp" alt="" width="128" height="100" />
                            <div>
                                <h4>Tap Add on the words you want</h4>
                                <p>Try it here:</p>
                                <WordRowDemo word={words[4]} lang={lang} />
                            </div>
                        </li>
                        <li className={styles.step}>
                            <img src="/images/topics/rv-later.webp" alt="" width="128" height="100" />
                            <div>
                                <h4>Review a few minutes a day</h4>
                                <p>Get a word right and it waits longer before it comes back.</p>
                                <div className={styles.gaps} aria-label="A word you keep getting right comes back later today, then tomorrow, next week and next month">
                                    {GAPS.map((g) => (
                                        <span key={g} className={styles.gap}>{g}</span>
                                    ))}
                                </div>
                            </div>
                        </li>
                    </ol>
                </section>
            </div>
        </div>
    );
}
