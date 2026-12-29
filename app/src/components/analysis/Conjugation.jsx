import { useMemo } from 'react';
import WordBuild from './WordBuild';
import styles from '@/styles/components/sentenceanalyzer/conjugation.module.scss';
import { useLanguage } from '@/contexts/LanguageContext';
import getFontClass from '@/lib/fontClass';
import { buildWord } from '@/lib/wordBuild';

const Conjugation = ({
    wordInfo,
    language,
    mistakes,
    showPronunciation = false
}) => {
    const { t } = useLanguage();
    const steps = wordInfo?.grammar?.conjugation?.steps;
    const build = useMemo(() => buildWord(wordInfo, language, mistakes), [steps, wordInfo?.text, wordInfo?.dictionary_form, language, mistakes]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!wordInfo || !wordInfo.grammar?.conjugation) return null;

    const { conjugation } = wordInfo.grammar;

    return (
        <div className={`${styles.conjugation} ${getFontClass(language)}`}>
            
            <div className={styles.tags}>
                {conjugation.tense && (
                    <span className={styles.tag}>
                        {conjugation.tense.replaceAll('_', ' ')}
                    </span>
                )}
                {conjugation.formality && language !== 'ja' && (
                    <span className={styles.tag}>
                        {conjugation.formality.replaceAll('_', ' ')}
                    </span>
                )}
                {/* Russian specific tags */}
                {language === 'ru' && (
                    <>
                        {conjugation.person && <span className={styles.tag}>{conjugation.person}</span>}
                        {conjugation.number && <span className={styles.tag}>{conjugation.number}</span>}
                        {conjugation.gender && <span className={styles.tag}>{conjugation.gender}</span>}
                        {conjugation.mood && <span className={styles.tag}>{conjugation.mood}</span>}
                    </>
                )}
            </div>
            
            {build ? (
                <>
                    <div className={styles.header}>
                        {t('analysis.conjugation.steps')}
                        {/* Misspelled: the steps lead to the right word, so say which is which. */}
                        {build.instead && (
                            <span className={styles.fixed}>
                                {build.soft ? <>{build.instead} <span aria-hidden="true">→</span></> : <s>{build.instead}</s>} <b>{build.frames.at(-1).form}</b>
                            </span>
                        )}
                    </div>
                    <WordBuild key={`${wordInfo.dictionary_form}>${wordInfo.text}`} build={build} language={language} showPronunciation={showPronunciation} />
                </>
            ) : steps?.length > 0 && (
                // Nothing changes shape (지, bring): just the notes.
                <ul className={styles.plain}>
                    {steps.map((step, index) => (
                        <li key={index}>
                            <strong>{typeof step === 'string' ? step : step.step}</strong>
                            {step.explanation && <p>{step.explanation}</p>}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

export default Conjugation;
