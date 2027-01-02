'use client';
import { useState, useEffect, useMemo, useRef } from 'react';
import Breakdown from '@/components/analysis/Breakdown';
import AudioPlayer from '@/components/analysis/AudioPlayer';
import WordsList from '@/components/analysis/WordsList';
import GrammarPoints from '@/components/analysis/GrammarPoints';
import WordInfo from '@/components/analysis/WordInfo';
import SentenceNotes from '@/components/analysis/SentenceNotes';
import Variants from '@/components/analysis/Variants';
import CulturalNotes from '@/components/analysis/CulturalNotes';
import SaveButton from '@/components/analysis/SaveButton';
import ShareButton from '@/components/analysis/ShareButton';
import SettingsButton from '@/components/analysis/SettingsButton';
import LyricalDevices from '@/components/analysis/LyricalDevices';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useAdmin } from '@/contexts/AdminContext';
import styles from '@/styles/components/sentenceanalyzer/analysis.module.scss';
import getFontClass from '@/lib/fontClass';
import QuotaDisplay from '@/components/QuotaDisplay';
import RecentlyAnalyzed from '@/components/analysis/RecentlyAnalyzed';
import NextSteps from '@/components/analysis/NextSteps';
import PhraseKeep from '@/components/analysis/PhraseKeep';
import { usePhraseBehindTry } from '@/lib/lastPhrase';
import { usePastLimit } from '@/lib/pastLimit';
import FitLine from '@/components/analysis/FitLine';
import MistakesCard from '@/components/analysis/MistakesCard';
import { mistakesForBuild } from '@/lib/mistakeMarks';
import ReportBreakdown from './ReportBreakdown';
import AnalysisLayers from '@/components/analysis/layers/AnalysisLayers';
import useSavedWords from '@/hooks/useSavedWords';
import useSheetSwipe from '@/hooks/useSheetSwipe';
import { markStage } from '@/lib/todayLoop';

const Analysis = ({
    analysis,
    originalLanguage,
    translationLanguage,
    voice1,
    voice2,
    voice1Slow,
    voice2Slow,
    showTransition,
    sentenceId,
    shareKey,
    doNotCache,
    onCacheStatusChange,
    isLyric,
    inParagraph = false,
    // What they typed, when we put it into the language they're learning first.
    typedText = null
}) => {
    const { t, language, supportedAnalysisLanguages } = useLanguage();
    const { user, loading: authLoading } = useAuth();
    const { isAdmin } = useAdmin();
    const [prevWord, setPrevWord] = useState(null);
    const [wordInfo, setWordInfo] = useState(false);
    const [shouldAnimate, setShouldAnimate] = useState(false);
    const [showPronunciation, setShowPronunciation] = useState(true);
    const [activeSection, setActiveSection] = useState('breakdown');
    const [isClosing, setIsClosing] = useState(false);
    const [cacheUpdating, setCacheUpdating] = useState(false);
    const [cacheMessage, setCacheMessage] = useState('');
    const [cacheError, setCacheError] = useState('');

    // What was wrong in the learner's writing, for the word build in the sidebar
    const sentence = analysis.sentence;
    const wordFixes = useMemo(() => (isLyric ? undefined : mistakesForBuild(sentence, originalLanguage)), [isLyric, sentence, originalLanguage]);

    const savedWordsState = useSavedWords({
        analysis,
        originalLanguage,
        translationLanguage,
        sentenceId,
    });

    // Signed out: a quick self-test on this sentence's words right under the
    // breakdown, then the ask to keep them (with the phrase page's word first
    // when they came from one). Signed out means the session has loaded and has no user.
    const signedOut = !authLoading && !user;
    const phrase = usePhraseBehindTry(signedOut && !isLyric);
    const phraseKeep = signedOut && !isLyric && (!!phrase || savedWordsState.words.filter((w) => w?.originalWord && w?.translatedWord).length >= 2);
    // A page try past the free tries: say it was on us, next to the sign-up ask.
    const pastLimit = usePastLimit(sentenceId, signedOut && !isLyric);

    const nextStepsProps = {
        sentenceId: isLyric ? null : sentenceId,
        words: savedWordsState.words,
        unsavedWords: savedWordsState.unsavedWords,
        savedLoading: savedWordsState.loading,
        addingAll: savedWordsState.addingAll,
        saveAll: savedWordsState.saveAll,
        showParagraphLink: !inParagraph,
        askNext: !isLyric && !inParagraph,
        language: originalLanguage,
        hideAnonKeep: phraseKeep,
        pastLimit,
    };

    const sectionRefs = {
        breakdown: useRef(null),
        notes: useRef(null),
        words: useRef(null),
        grammar: useRef(null),
        lyrical: useRef(null),
    };

    const scrollToSection = (section) => {
        if (sectionRefs[section]?.current) {
            sectionRefs[section].current.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'start'
            });
        }
    };

    const capitalize = (word) => {
        return word.charAt(0).toUpperCase() + word.slice(1);
    }

    useEffect(() => {
        if (!isLyric) markStage('understand');
    }, [isLyric]);

    // Initialize showPronunciation from localStorage
    useEffect(() => {
        const savedPref = localStorage.getItem('showPronunciation');
        if (savedPref !== null) {
            setShowPronunciation(JSON.parse(savedPref));
        }
    }, []);

    useEffect(() => {
        if (!wordInfo) {
            setPrevWord(null);
            return;
        }
        
        if (wordInfo.dictionary_form !== prevWord) {
            setShouldAnimate(true);
            setTimeout(() => {
                setShouldAnimate(false);
            }, 200);
        }
        setPrevWord(wordInfo.dictionary_form);
    }, [wordInfo]);

    useEffect(() => {
        if (showTransition) {
          setWordInfo(null);
        }
    }, [showTransition]);

    // Intersection Observer for active section tracking
    useEffect(() => {
        const observerOptions = {
            root: null,
            rootMargin: '-20% 0px -60% 0px',
            threshold: 0
        };

        const observerCallback = (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    const sectionId = Object.keys(sectionRefs).find(key => sectionRefs[key].current === entry.target);
                    if (sectionId) {
                        setActiveSection(sectionId);
                    }
                }
            });
        };

        const observer = new IntersectionObserver(observerCallback, observerOptions);
        Object.values(sectionRefs).forEach(ref => {
            if (ref.current) observer.observe(ref.current);
        });

        return () => observer.disconnect();
    }, [analysis]);
    
    const handleCloseWordInfo = () => {
        setIsClosing(true);
        setTimeout(() => {
            setWordInfo(null);
            setIsClosing(false);
        }, 200);
    }

    // Phones and tablets: word details are a sheet you can swipe down to close.
    const sheetRef = useSheetSwipe(!!wordInfo, handleCloseWordInfo);

    const handleMarkDoNotCache = async () => {
        if (!sentenceId || cacheUpdating || doNotCache) {
            return;
        }

        setCacheUpdating(true);
        setCacheMessage('');
        setCacheError('');

        try {
            const response = await fetch(`/api/admin/sentences/${sentenceId}/do-not-cache`, {
                method: 'PATCH'
            });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.error || 'Failed to update sentence cache status');
            }

            onCacheStatusChange?.(true);
            setCacheMessage('This sentence will be regenerated on future submissions.');
        } catch (error) {
            setCacheError(error.message);
        } finally {
            setCacheUpdating(false);
        }
    };
    
    return(
        <div className={`${styles.analysis} ${showTransition ? styles.transition : ''}`}>
            
            {/* Navigation */}
            {!isLyric && (
            <nav className={styles.navigation} aria-label="Sections">
                <div className={styles.tabs}>
                    <button onClick={() => scrollToSection('breakdown')} className={activeSection === 'breakdown' ? styles.active : ''}>Sentence</button>
                    {analysis.sentence.context && <button onClick={() => scrollToSection('notes')} className={activeSection === 'notes' ? styles.active : ''}>Notes</button>}
                    <button onClick={() => scrollToSection('words')} className={activeSection === 'words' ? styles.active : ''}>Words</button>
                    <button onClick={() => scrollToSection('grammar')} className={activeSection === 'grammar' ? styles.active : ''}>Grammar</button>
                </div>
                <div className={styles.embeddedControls}>
                    <ShareButton sentenceId={shareKey || sentenceId} sentence={analysis.sentence.original} />
                    <SaveButton sentenceId={shareKey || sentenceId} />
                    <SettingsButton 
                        showPronunciation={showPronunciation} 
                        setShowPronunciation={setShowPronunciation} 
                        language={originalLanguage}
                    />
                </div>
            </nav>
            )}

            {!isLyric && <QuotaDisplay smallScreensOnly onResult />}

            <div className={styles.mainGrid}>
                <div className={styles.contentColumn}>
                    
                    {/* Header Card */}
                    <div ref={sectionRefs.breakdown} className={`${styles.card} ${styles.headerSection}`}>
                        <div className={styles.heroTop}>
                            <span className={styles.stageTag}>Understand</span>
                            <span className={styles.breadcrumbs}>
                                {originalLanguage.toUpperCase()} → {translationLanguage.toUpperCase()}
                            </span>
                        </div>
                        
                        {typedText && (
                            <p className={styles.typedText}>
                                {t('analysis.typedIn', { text: typedText, language: t(`languages.${supportedAnalysisLanguages[originalLanguage]}`) })}
                            </p>
                        )}
                        <div className={`${styles.sentence} ${getFontClass(originalLanguage)}`}>
                            {analysis.sentence.original}
                        </div>

                        <div className={styles.translation}>
                            {analysis.sentence.translation}
                        </div>

                        {!isLyric && <MistakesCard sentence={analysis.sentence} language={originalLanguage} />}

                        {isAdmin?.(user?.email) && sentenceId && !isLyric && (
                            <div className={styles.adminCacheControls}>
                                <button
                                    type="button"
                                    onClick={handleMarkDoNotCache}
                                    disabled={cacheUpdating || doNotCache}
                                >
                                    {doNotCache ? 'Marked do not cache' : cacheUpdating ? 'Marking...' : 'Do not cache'}
                                </button>
                                <span>
                                    {doNotCache
                                        ? 'Future matching submissions will regenerate this analysis.'
                                        : 'Exclude this analysis from duplicate reuse.'}
                                </span>
                                {cacheMessage && <p className={styles.cacheMessage}>{cacheMessage}</p>}
                                {cacheError && <p className={styles.cacheError}>{cacheError}</p>}
                            </div>
                        )}

                        <div className={styles.controls}>
                            <AudioPlayer
                                sentenceId={sentenceId}
                                isLyric={isLyric}
                                voice1={voice1}
                                voice2={voice2}
                                voice1Slow={voice1Slow}
                                voice2Slow={voice2Slow} />
                        </div>
                        <Breakdown 
                            analysis={analysis} 
                            language={originalLanguage}
                            setWordInfo={setWordInfo}
                            resetLockedWord={showTransition || isClosing}
                            shouldAnimate={shouldAnimate}
                            showPronunciation={showPronunciation}
                            savedWords={user && !savedWordsState.loading ? savedWordsState.savedWords : null} />
                        <div className={styles.legend}>
                            {user && !savedWordsState.loading && (
                                <>
                                    <span><i className={styles.legendNew} /> New to you</span>
                                    <span><i className={styles.legendKept} /> In your flashcards</span>
                                </>
                            )}
                            <span className={styles.legendHint}>Tap a word for details</span>
                        </div>
                        {phraseKeep && <PhraseKeep phrase={phrase} words={savedWordsState.words} language={originalLanguage} pastLimit={pastLimit} />}
                        {!isLyric && <FitLine sentenceId={sentenceId} />}
                        <AnalysisLayers
                            analysis={analysis}
                            language={originalLanguage}
                            sentenceKey={shareKey || sentenceId || analysis.sentence.original}
                            sentenceId={isLyric ? null : sentenceId}
                            autoPreview={!isLyric} />
                        {!isLyric && <ReportBreakdown sentenceId={sentenceId} sentence={analysis.sentence.original} />}
                    </div>
                    
                    {/* Next steps (shown here when the side column is a bottom sheet) */}
                    <div className={styles.inlineNextSteps}>
                        <NextSteps {...nextStepsProps} compact />
                    </div>

                    {/* Recently Analyzed Section */}
                    {/*<RecentlyAnalyzed />*/}

                    {/* Sentence Notes */}
                    {analysis.sentence.context || analysis.sentence.formality ? (
                        <div ref={sectionRefs.notes} className={styles.card}>
                            <SentenceNotes
                                analysis={analysis}
                                originalLanguage={originalLanguage}
                                showPronunciation={showPronunciation} />
                        </div>
                    ) : null}

                    {/* Word List */}
                    <div ref={sectionRefs.words} className={styles.card}>
                         <WordsList 
                            analysis={analysis} 
                            originalLanguage={originalLanguage} 
                            translationLanguage={translationLanguage}
                            showPronunciation={showPronunciation}
                            words={savedWordsState.words}
                            savedWords={savedWordsState.savedWords}
                            setSavedWords={savedWordsState.setSavedWords}
                            unsavedWords={savedWordsState.unsavedWords}
                            isSavedWordsLoading={savedWordsState.loading}
                            toggleWordInLibrary={savedWordsState.toggleWord}
                            saveAll={savedWordsState.saveAll}
                            addingAll={savedWordsState.addingAll} />
                    </div>

                    {/* Grammar Points */}
                    <div ref={sectionRefs.grammar} className={styles.card}>
                        <GrammarPoints 
                            analysis={analysis} 
                            language={originalLanguage}
                            translationLanguage={translationLanguage}
                            sentenceId={sentenceId}
                            sentenceKey={isLyric ? null : (shareKey || sentenceId)}
                            showPronunciation={showPronunciation} />
                    </div>
                </div>

                {/* Sidebar / Bottom Sheet for Word Info */}
                <div ref={sheetRef} data-word-open={wordInfo ? '' : undefined} className={`${styles.sidebarColumn} ${wordInfo ? styles.active : ''} ${isClosing ? styles.closing : ''}`}>
                    {wordInfo ? (
                         <WordInfo 
                            wordInfo={wordInfo}
                            mistakes={wordFixes}
                            language={originalLanguage}
                            translationLanguage={translationLanguage}
                            shouldAnimate={shouldAnimate}
                            showPronunciation={showPronunciation}
                            onClose={handleCloseWordInfo} />
                    ) : (
                        <div className={styles.sidebarIdle}>
                            <NextSteps {...nextStepsProps} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default Analysis;
