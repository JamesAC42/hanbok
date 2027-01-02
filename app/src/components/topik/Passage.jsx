'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { usePopup } from '@/contexts/PopupContext';
import { addWord } from '@/api/words';
import { queuePendingSave } from '@/lib/pendingSaves';
import { isPunct } from '@/components/learn/Example';
import { track } from '@/lib/analytics';
import learn from '@/styles/pages/learn.module.scss';
import styles from '@/styles/pages/topik.module.scss';

// One TOPIK-style passage: read it, tap a word when stuck, answer, then see why.
// The translation stays folded so the page works as practice; it is still in the HTML.
export default function Passage({ passage, level, number }) {
    const router = useRouter();
    const { user } = useAuth();
    const { setLanguage } = useLanguage();
    const { showLoginRequiredPopup } = usePopup();
    const [open, setOpen] = useState(null); // "sentence-word"
    const [saved, setSaved] = useState({});
    const [picked, setPicked] = useState(null);
    const source = 'topik_reading';

    const save = async (part) => {
        const word = part.base || part.t;
        if (!user) {
            queuePendingSave({ ko: word, en: part.g, lang: 'ko' });
            track('seo_save_click', { page: window.location.pathname });
            showLoginRequiredPopup('save-word', { word, meaning: part.g });
            return;
        }
        setSaved((s) => ({ ...s, [word]: 'saving' }));
        try {
            const res = await addWord({ originalWord: word, translatedWord: part.g, originalLanguage: 'ko', translationLanguage: 'en' });
            setSaved((s) => ({ ...s, [word]: res.reachedLimit ? 'limit' : 'saved' }));
        } catch {
            setSaved((s) => ({ ...s, [word]: null }));
        }
    };

    const breakDown = (sentence) => {
        setLanguage('ko');
        try {
            localStorage.setItem('pendingAnalysis', sentence);
            localStorage.setItem('pendingAnalysisRun', '1');
        } catch { /* private mode */ }
        track('seo_try', { source, own: 0 });
        router.push('/analyze');
    };

    const pick = (i) => {
        if (picked !== null) return;
        setPicked(i);
        track('topik_reading_answer', { level, passage: passage.slug, right: i === passage.answer ? 1 : 0 });
    };

    return (
        <section id={passage.slug} className={styles.passage}>
            <p className={learn.label}>{number}. {passage.kind}</p>
            <h2 className={styles.passageTitle}>{passage.title}</h2>
            <div className={styles.text} lang="ko">
                {passage.sentences.map((s, si) => (
                    <div key={s.ko} className={styles.sentence}>
                        {s.words.map((w, wi) => {
                            const key = `${si}-${wi}`;
                            return (
                                <button key={key} type="button" className={`${styles.word} ${open === key ? styles.wordOpen : ''}`}
                                    onClick={() => setOpen(open === key ? null : key)} aria-expanded={open === key}>
                                    {w.parts.map((p, pi) => <span key={pi}>{p.t}</span>)}
                                </button>
                            );
                        })}
                        {open?.startsWith(`${si}-`) && (
                            <div className={`${learn.exampleDetail} ${styles.detail}`}>
                                {s.words[Number(open.split('-')[1])].parts.filter((p) => !isPunct(p)).map((p, pi) => {
                                    const word = p.base || p.t;
                                    const state = saved[word];
                                    return (
                                        <div key={pi} className={learn.detailRow}>
                                            <span className={`${learn.detailWord} ${p.particle ? learn.detailParticle : ''}`}>{p.t}{p.base && <small> ({p.base})</small>}</span>
                                            <span className={learn.detailGloss} lang="en">{p.g}</span>
                                            {!p.particle && (
                                                <button type="button" lang="en" className={learn.saveButton} onClick={() => save(p)} disabled={state === 'saving' || state === 'saved'}>
                                                    {state === 'saved' ? 'Saved' : state === 'limit' ? 'Deck full' : state === 'saving' ? '...' : 'Save'}
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                                <button type="button" lang="en" className={styles.sentenceLink} onClick={() => breakDown(s.ko)}>Break down this whole sentence</button>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            <p className={styles.question} lang="ko">{passage.question}</p>
            <p className={styles.questionEn}>{passage.questionEn}</p>
            <ol className={styles.choices}>
                {passage.choices.map((c, i) => {
                    const state = picked === null ? '' : i === passage.answer ? learn.right : i === picked ? learn.wrong : learn.dim;
                    return (
                        <li key={c}>
                            <button type="button" className={`${learn.choice} ${styles.choice} ${state}`} onClick={() => pick(i)}>
                                <span lang="ko">{'①②③④'[i]} {c}</span>
                                {picked !== null && <small>{passage.choicesEn[i]}</small>}
                            </button>
                        </li>
                    );
                })}
            </ol>
            {picked !== null && (
                <div className={`${learn.quizFeedback} ${picked === passage.answer ? learn.right : learn.wrong}`} role="status">
                    <span><strong>{picked === passage.answer ? 'Correct!' : 'Not quite.'}</strong> {passage.why}</span>
                </div>
            )}
            <details className={styles.translation}>
                <summary>Show the English</summary>
                {passage.sentences.map((s) => <p key={s.ko}>{s.en}</p>)}
            </details>
        </section>
    );
}
