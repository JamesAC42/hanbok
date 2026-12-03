'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { usePopup } from '@/contexts/PopupContext';
import { addWord } from '@/api/words';
import { queuePendingSave } from '@/lib/pendingSaves';
import { track } from '@/lib/analytics';
import styles from '@/styles/pages/learn.module.scss';

// A tappable example sentence. `words` is a list of chips; each chip has parts
// ({ t, g, particle?, base?, gloss?, r? }). Particles are colored, and tapping a chip
// opens its meaning with a Save button that adds the word to the reader's deck.
// Everything is in the server HTML, so search engines read the breakdown too.
// `r` is a kana reading shown above the part (furigana) for Japanese kanji.
// Punctuation (",", "?", "…") rides along in a chip's parts but is not a word:
// it stays plain in the sentence and never gets its own row in the detail panel.
const PUNCT = /^[\s\p{P}\p{S}]+$/u;
export const isPunct = (part) => PUNCT.test(part.t || '');

const Example = ({ words, translation, note, lang = 'ko', source, cta = 'Full breakdown' }) => {
    const router = useRouter();
    const { user } = useAuth();
    const { setLanguage } = useLanguage();
    const { showLoginRequiredPopup } = usePopup();
    const [open, setOpen] = useState(null);
    const [saved, setSaved] = useState({});
    // Japanese and Chinese are written without spaces between words.
    const sentence = words.map((w) => w.parts.map((p) => p.t).join('')).join(lang === 'ja' || lang === 'zh' ? '' : ' ');
    const text = (p) => (p.r ? <ruby>{p.t}<rt>{p.r}</rt></ruby> : p.t);

    const save = async (part) => {
        const word = part.base || part.t;
        if (!user) {
            queuePendingSave({ ko: word, en: part.gloss || part.g, lang });
            track('seo_save_click', { page: window.location.pathname });
            showLoginRequiredPopup('save-word', { word, meaning: part.gloss || part.g });
            return;
        }
        setSaved((s) => ({ ...s, [word]: 'saving' }));
        try {
            const res = await addWord({
                originalWord: word,
                translatedWord: part.gloss || part.g,
                originalLanguage: lang,
                translationLanguage: 'en',
            });
            setSaved((s) => ({ ...s, [word]: res.reachedLimit ? 'limit' : 'saved' }));
        } catch {
            setSaved((s) => ({ ...s, [word]: null }));
        }
    };

    const breakDown = () => {
        setLanguage(lang);
        // The analyze page picks this up and fills its input.
        try {
            localStorage.setItem('pendingAnalysis', sentence);
            // Pages that pass a source start the breakdown right away and count the try.
            if (source) localStorage.setItem('pendingAnalysisRun', '1');
        } catch { /* private mode: the analyzer opens empty */ }
        if (source) track('seo_try', { source, own: 0 });
        router.push('/analyze');
    };

    const active = open !== null ? words[open] : null;

    return (
        <figure className={styles.example}>
            <div className={styles.exampleSentence} lang={lang}>
                {words.map((w, i) => (
                    <button
                        key={i}
                        type="button"
                        className={`${styles.chip} ${open === i ? styles.chipOpen : ''}`}
                        onClick={() => setOpen(open === i ? null : i)}
                        aria-expanded={open === i}
                    >
                        {w.parts.map((p, j) => (
                            <span key={j} className={isPunct(p) ? styles.punct : p.particle ? styles.particle : undefined}>{text(p)}</span>
                        ))}
                    </button>
                ))}
            </div>
            <figcaption className={styles.exampleTranslation}>{translation}</figcaption>

            {active && (
                <div className={styles.exampleDetail}>
                    {active.parts.filter((p) => !isPunct(p)).map((p, j) => {
                        const word = p.base || p.t;
                        const state = saved[word];
                        return (
                            <div key={j} className={styles.detailRow}>
                                <span className={`${styles.detailWord} ${p.particle ? styles.detailParticle : ''}`} lang={lang}>
                                    {text(p)}
                                    {p.base && <small> ({p.base})</small>}
                                </span>
                                <span className={styles.detailGloss}>{p.g}</span>
                                {!p.particle && (
                                    <button
                                        type="button"
                                        className={styles.saveButton}
                                        onClick={() => save(p)}
                                        disabled={state === 'saving' || state === 'saved'}
                                    >
                                        {state === 'saved' ? 'Saved' : state === 'limit' ? 'Deck full' : state === 'saving' ? '...' : 'Save'}
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            <div className={styles.exampleFoot}>
                {note && <p className={styles.exampleNote}>{note}</p>}
                <button type="button" className={`${styles.breakDownButton} ${source ? styles.breakDownStrong : ''}`} onClick={breakDown}>
                    {cta}
                </button>
            </div>
        </figure>
    );
};

export default Example;
