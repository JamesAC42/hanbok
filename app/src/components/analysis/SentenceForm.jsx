'use client';
import Mascot from '@/components/Mascot';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { usePopup } from '@/contexts/PopupContext';
import { track, getAttribution } from '@/lib/analytics';
import { rememberSentence } from '@/lib/pendingSentence';
import { playFinishedSound } from '@/lib/finishedSound';
import { readAnalysisResponse } from '@/lib/analysisStream';
import StreamingPreview from '@/components/analysis/StreamingPreview';

import TextInput from '@/components/TextInput';
import Button from '@/components/Button';

import styles from '@/styles/components/sentenceanalyzer/sentenceform.module.scss';
import { SvgSpinnersRingResize } from '@/components/icons/RingSpin';
import { MaterialSymbolsCancel } from '@/components/icons/Close';
import { Upload } from '@/components/icons/Upload';
import { Camera } from '@/components/icons/Camera';
import CameraCapture from '@/components/analysis/CameraCapture';
import { fileToSizedDataUrl } from '@/lib/imageShrink';

import { useTheme } from '@/contexts/ThemeContext';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import TranslationSwitcher from '@/components/TranslationSwitcher';
import { sentenceHref } from '@/lib/sentenceLink';
import { rememberAnonSentence } from '@/lib/anonSentences';
import { markPastLimit } from '@/lib/pastLimit';
import { saveWallSentence, takeWallSentence } from '@/lib/wallSentence';
import { takePendingImage, saveWallImage, takeWallImage } from '@/lib/wallImage';
import { saveWaitingSentence, clearWaitingSentenceIf } from '@/lib/waitingSentence';
import { inputScript, lengthBucket, canSayItInstead } from '@/lib/inputScript';

const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2MB

// Add audio reference for the paste sound effect
const pasteSound = typeof Audio !== 'undefined' ? new Audio('/sound_effects/paste_click.mp3') : null;
const startSound = typeof Audio !== 'undefined' ? new Audio('/sound_effects/start_analysis.mp3') : null;

const SentenceForm = ({
    analysis,
    setAnalysis,
    setVoice1,
    setVoice2,
    setVoice1Slow,
    setVoice2Slow,
    setTransition,
    translationMode,
    setTranslationMode
}) => {
    const { t, language, nativeLanguage, supportedAnalysisLanguages } = useLanguage();
    const { isAuthenticated, user, fetchSession, decrementRemainingImageExtracts, decrementRemainingSentenceAnalyses, updateWeeklySentenceQuota } = useAuth();
    const { showLimitReachedPopup, showLoginRequiredPopup } = usePopup();
    const [text, setText] = useState('');
    const [textContext, setTextContext] = useState('');
    const [loading, setLoading] = useState(false);
    // The analysis so far, while the server streams it (STREAM_ANALYSIS).
    const [streamPreview, setStreamPreview] = useState(null);
    // The analysis is back and we're moving to its page.
    const [opening, setOpening] = useState(false);
    const [error, setError] = useState(null);
    const [loadingMessageIndex, setLoadingMessageIndex] = useState(0);
    const [imagePreview, setImagePreview] = useState(null);
    const [isProcessingImage, setIsProcessingImage] = useState(false);
    const fileInputRef = useRef(null);
    const cameraInputRef = useRef(null);
    // 'phone' uses the native camera via <input capture>; 'webcam' opens our
    // viewfinder; null hides the button (no camera found).
    const [cameraMode, setCameraMode] = useState(null);
    const [webcamOpen, setWebcamOpen] = useState(false);
    const textInputRef = useRef(null);
    const router = useRouter();
    const { theme } = useTheme();

    const loadingMessages = [
        t('sentenceForm.loading.structure'),
        t('sentenceForm.loading.grammar'),
        t('sentenceForm.loading.pronunciation'),
        t('sentenceForm.loading.kimchi'),
        t('sentenceForm.loading.elements'),
        t('sentenceForm.loading.breakdown')
    ];

    const getLocalizedPlaceholder = () => {
        const languageKey = supportedAnalysisLanguages[language];
        const languageName = t(`languages.${languageKey}`);
        return t('sentenceForm.placeholder').replace('{language}', languageName);
    };

    const getNativePlaceholder = () => {
        const languageKey = supportedAnalysisLanguages[nativeLanguage];
        const languageName = t(`languages.${languageKey}`);
        return t('sentenceForm.placeholderNative').replace('{language}', languageName);
    };

    const getContextPlaceholder = () => {
        return t('sentenceForm.placeholderContext');
    }

    useEffect(() => {
        let intervalId;
        if (loading) {
            intervalId = setInterval(() => {
                setLoadingMessageIndex((prev) => 
                    (prev + 1) % loadingMessages.length
                );
            }, 3000);
        }
        return () => {
            if (intervalId) clearInterval(intervalId);
        };
    }, [loading]);

    // Set by window.runInputText: analyze as soon as the text is in.
    const [autoRun, setAutoRun] = useState(false);
    // The text a page handed over to run (phrase page, landing demo). Signed out,
    // that try still shows its breakdown past the free tries (server ANON_PAGE_EXTRA).
    const pageTryRef = useRef(null);

    // Signed up from the wall (in place with Google, or via /login and back):
    // run the sentence that was stopped, so the first thing they see is its breakdown.
    useEffect(() => {
        if (!isAuthenticated) return;
        const saved = takeWallSentence();
        if (!saved) return;
        track('wall_sentence_run', { language });
        pageTryRef.current = null;
        setText(saved.text);
        setAutoRun(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated]);

    // A photo the wall stopped (signed out), run once they have an account.
    useEffect(() => {
        if (!isAuthenticated) return;
        const image = takeWallImage();
        if (!image) return;
        track('wall_image_run', { language });
        setText('');
        setImagePreview(image);
        setAutoRun(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated]);

    // A photo picked on a landing page (LiveDemo's photo button): run it now.
    // Signed out, that opens the wall with the photo waiting (handleSubmit).
    useEffect(() => {
        const image = takePendingImage();
        if (!image) return;
        setText('');
        setImagePreview(image);
        setAutoRun(true);
    }, []);

    useEffect(() => {
        // Expose setText function globally so it can be accessed by SentenceAnalyzer
        window.setInputText = setText;
        window.runInputText = (value) => {
            pageTryRef.current = value;
            setText(value);
            setAutoRun(true);
        };
        
        // Cleanup
        return () => {
            delete window.setInputText;
            delete window.runInputText;
        };
    }, []);

    useEffect(() => {
        if (!autoRun || (!text && !imagePreview)) return;
        setAutoRun(false);
        handleSubmit({ preventDefault() {} });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [autoRun, text, imagePreview]);

    // Focus the text input when component mounts
    useEffect(() => {
        if (textInputRef.current) {
            textInputRef.current.focus();
        }
    }, []);

    // Function to play the paste sound
    const playPasteSound = () => {
        const shouldPlay = localStorage.getItem('playSoundEffects') !== 'false';
        if (shouldPlay && pasteSound) {
            pasteSound.currentTime = 0;
            pasteSound.volume = 0.2;
            pasteSound.play().catch(err => console.error('Error playing sound:', err));
        }
    };
    const playStartSound = () => {
        const shouldPlay = localStorage.getItem('playSoundEffects') !== 'false';
        if (shouldPlay && startSound) {
            startSound.currentTime = 0;
            startSound.volume = 0.02;
            startSound.play().catch(err => console.error('Error playing sound:', err));
        }
    };

    useEffect(() => {
        const handleGlobalPaste = (e) => {
            if (!e.clipboardData?.items) return;
            
            const items = e.clipboardData.items;
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    e.preventDefault();
                    const blob = items[i].getAsFile();
                    // Large screenshots are shrunk to fit the upload limit.
                    fileToSizedDataUrl(blob, MAX_IMAGE_SIZE).then((dataUrl) => {
                        if (!dataUrl) {
                            setError({
                                type: 'file_too_large',
                                message: t('sentenceForm.errors.file_too_large')
                            });
                            return;
                        }
                        setImagePreview(dataUrl);
                        setText('');
                        playPasteSound();
                    });
                    return;
                }
            }
        };

        document.addEventListener('paste', handleGlobalPaste);
        
        return () => {
            document.removeEventListener('paste', handleGlobalPaste);
        };
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const coarse = window.matchMedia?.('(pointer: coarse)').matches;
        const canStream = !!navigator.mediaDevices?.getUserMedia;
        // Phones use our in-page viewfinder too: handing off to the camera
        // app lets Android reload the tab and lose the photo.
        if (coarse) {
            setCameraMode(canStream ? 'webcam' : 'phone');
            return;
        }
        if (!canStream || !navigator.mediaDevices.enumerateDevices) return;
        navigator.mediaDevices.enumerateDevices()
            .then((devices) => {
                if (devices.some((d) => d.kind === 'videoinput')) setCameraMode('webcam');
            })
            .catch(() => {});
    }, []);

    const addImage = async (file, via) => {
        if (!file) return;
        // Camera apps sometimes report no type or application/octet-stream,
        // so only refuse files that are clearly something else.
        if (/^(video|audio|text)\//.test(file.type) || file.type === 'application/pdf') {
            setError({
                type: 'invalid_file',
                message: t('sentenceForm.errors.invalid_file')
            });
            return;
        }
        // Big photos are shrunk to fit; only unreadable ones are refused.
        const dataUrl = await fileToSizedDataUrl(file, MAX_IMAGE_SIZE).catch(() => null);
        if (!dataUrl) {
            setError({
                type: 'file_too_large',
                message: t('sentenceForm.errors.file_too_large')
            });
            return;
        }
        setError(null);
        setImagePreview(dataUrl);
        setText('');
        playPasteSound();
        if (via) track('image_added', { via });
    };

    const handleFileUpload = (event) => {
        const file = event.target.files[0];
        // Clear so picking the same file again still fires onChange.
        event.target.value = '';
        addImage(file, 'file');
    };

    const handleCameraFile = (event) => {
        const file = event.target.files[0];
        event.target.value = '';
        addImage(file, 'camera');
    };

    const openCamera = () => {
        if (cameraMode === 'phone') {
            cameraInputRef.current?.click();
        } else if (cameraMode === 'webcam') {
            setWebcamOpen(true);
        }
    };

    const handleWebcamCapture = (dataUrl) => {
        setWebcamOpen(false);
        setError(null);
        setImagePreview(dataUrl);
        setText('');
        playPasteSound();
        track('image_added', { via: 'webcam' });
    };

    // Permission denied or the camera is busy: say so and suggest uploading.
    const handleWebcamUnavailable = () => {
        setWebcamOpen(false);
        setError({ type: 'camera_unavailable', message: t('sentenceForm.camera.unavailable') });
    };

    const handlePaste = (e) => {
        const items = e.clipboardData?.items;
        if (!items) return;

        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                e.preventDefault();
                addImage(items[i].getAsFile(), 'paste');
                return;
            }
        }
    };

    const clearImage = () => {
        setImagePreview(null);
    };

    const triggerFileInput = () => {
        fileInputRef.current?.click();
    };

    // Function to show appropriate rate limit notification popup
    const showRateLimitNotification = (notification) => {
        if (!notification) return;
        
        // Update weekly sentence quota in the user session with values from the server
        // This takes precedence over our client-side calculations
        if (isAuthenticated && notification.weekSentencesUsed !== undefined) {
            updateWeeklySentenceQuota(
                notification.weekSentencesUsed,
                notification.weekSentencesTotal,
                notification.weekSentencesRemaining
            );
        }
        
        // Create custom popup message based on notification type
        let popupType = '';
        
        switch (notification.type) {
            case 'firstFiveUsed':
                popupType = 'first-five-used';
                break;
            case 'fifteenRemaining':
                popupType = 'fifteen-remaining';
                break;
            case 'fiveRemaining':
                popupType = 'five-remaining';
                break;
            default:
                return; // Don't show popup for unknown notification types
        }
        
        // Use the existing popup system to show the notification
        showLimitReachedPopup(popupType);
    };
    
    // Function to show a message when a purchased analysis is used
    const showPurchasedAnalysisUsage = (remainingCount) => {
        setError({
            type: 'purchased_analysis_used',
            message: `You used 1 of your purchased sentence analyses. You have ${remainingCount - 1} remaining.`
        });
        
        // Clear the message after 3 seconds
        setTimeout(() => {
            setError(null);
        }, 3000);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setOpening(false);
        setError(null);

        // If we have no text and no image, show error
        if (!text && !imagePreview) {
            setError({
                type: 'empty'
            });
            setLoading(false);
            return;
        }

        // Check if user has reached image extraction limit
        if (imagePreview && user && (user.tier === 0 || user.tier === 1) && user.remainingImageExtracts <= 0) {
            setLoading(false);
            showLimitReachedPopup('image-extracts');
            return;
        }

        if (imagePreview && !isAuthenticated) {
            setLoading(false);
            // Keep the photo through sign-up; the wall shows it and it runs after.
            const kept = await saveWallImage(imagePreview);
            track('wall_image_saved', { kept: kept ? 1 : 0 });
            showLoginRequiredPopup('image-extracts', kept ? { image: imagePreview } : null);
            return;
        }

        // If submitting an image, set isProcessingImage to true
        if (imagePreview) {
            setIsProcessingImage(true);
        }

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 100000);

            // Send either the text or the image data
            const dataToSend = imagePreview ? imagePreview : text;
            const source = imagePreview ? 'image' : 'text';
            // Visitors from a paid ad don't get the extra page tries (#288): Meta ad
            // visitors used to sign up at the wall on their third try, and their
            // sign-ups nearly stopped once the wall moved back.
            const paidVisit = /^(paid|paid_social|cpc|ads)$/i.test(getAttribution()?.utm_medium || '');
            const fromPage = !isAuthenticated && !imagePreview && !translationMode && pageTryRef.current === text && !paidVisit;
            pageTryRef.current = null;

            playStartSound();
            const startedAt = performance.now();
            setStreamPreview(null);
            const response = await fetch('/api/submit', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    text: dataToSend,
                    originalLanguage: language,
                    translationLanguage: nativeLanguage,
                    translate: translationMode,
                    translationContext: textContext,
                    ...(fromPage && { fromPage: true }),
                    // The server streams only when STREAM_ANALYSIS is on.
                    stream: true
                }),
                signal: controller.signal
            });

            let firstPartialAt = null;
            const data = await readAnalysisResponse(response, (partial) => {
                if (!firstPartialAt) {
                    firstPartialAt = Date.now();
                    track('analyze_stream_first', { language, ms: Math.round(performance.now() - startedAt) });
                }
                setStreamPreview(partial);
            });
            clearTimeout(timeoutId);

            // If rate limit exceeded, show error
            if (data.message?.error?.type === 'rate_limit_exceeded') {
                setError({
                    type: 'rate_limit_exceeded',
                    message: data.message.error.message
                });
                
                // Keep what they typed: the popup shows it, and checkout success runs it
                if (!imagePreview) saveWaitingSentence(text, language, user?.userId);
                showLimitReachedPopup('sentence-analyses');
                setLoading(false);
                return;
            }

            // Signed-out visitor used their free tries: ask for a free account
            if (data.message?.error?.type === 'signup_required') {
                setError({
                    type: 'signup_required',
                    message: data.message.error.message
                });
                track('signup_wall', { language, source });
                if (!imagePreview) saveWallSentence(text, language);
                showLoginRequiredPopup('sentence-analyses', imagePreview ? null : { text });
                setLoading(false);
                return;
            }

            if(data.message.isValid) {
                // If this is an image submission and user is logged in
                if (imagePreview && isAuthenticated && (user.tier === 0 || user.tier === 1)) {
                    decrementRemainingImageExtracts();
                }
                
                // If this request used a purchased analysis, decrement the counter
                if (data.usedPurchasedAnalysis && isAuthenticated) {
                    decrementRemainingSentenceAnalyses();
                    showPurchasedAnalysisUsage(user.remainingSentenceAnalyses);
                }
                
                // Clear image preview
                setImagePreview(null);
                
                // Update analysis state in parent component
                //setAnalysis(data.message.analysis);
                
                // Clear voice keys
                setVoice1?.(null);
                setVoice2?.(null);
                setVoice1Slow?.(null);
                setVoice2Slow?.(null);
                
                // Show transition animation
                setTransition(true);
                
                // Tells components/CardTrialOffer a breakdown just finished, and
                // hands the first-run nudge (components/onboarding) its words.
                try {
                    window.dispatchEvent(new CustomEvent('hanbok:breakdown-done', {
                        detail: {
                            analysis: data.message.analysis,
                            originalLanguage: data.originalLanguage,
                            translationLanguage: data.translationLanguage,
                            sentenceId: data.sentenceId,
                        },
                    }));
                } catch {}

                // The first breakdown started the Plus trial: reload the session so
                // the trial banner and Plus features show up right away.
                if (data.plusTrialStarted) {
                    track('trial_start', { source: 'firstBreakdown' });
                    fetchSession?.();
                } else if (isAuthenticated && user?.tier === 0 && !data.usedPurchasedAnalysis) {
                // For free users, always update the weekly sentence quota information after each analysis
                    // If the server sent weekly quota info, use it
                    if (data.weeklyQuota) {
                        updateWeeklySentenceQuota(
                            data.weeklyQuota.weekSentencesUsed,
                            data.weeklyQuota.weekSentencesTotal,
                            data.weeklyQuota.weekSentencesRemaining
                        );
                    } else {
                        // Otherwise, calculate locally
                        const newWeekSentencesUsed = (user.weekSentencesUsed || 0) + 1;
                        const weekSentencesTotal = user.weekSentencesTotal || 5;
                        const newWeekSentencesRemaining = Math.max(0, weekSentencesTotal - newWeekSentencesUsed);
                        
                        updateWeeklySentenceQuota(
                            newWeekSentencesUsed,
                            weekSentencesTotal,
                            newWeekSentencesRemaining
                        );
                    }
                }
                
                // If there's a notification about rate limits, show it as a popup
                if (data.notification) {
                    // Show appropriate popup based on notification type
                    setTimeout(() => {
                        showRateLimitNotification(data.notification);
                    }, 500);
                }
                
                track('analyze', { language, source, signedIn: isAuthenticated, ...(data.pageTryPastLimit && { pastLimit: 1 }) });
                if (!isAuthenticated) rememberAnonSentence(data.publicId);
                if (data.pageTryPastLimit) markPastLimit(data.sentenceId);
                
                // Go to the result page and hand it the analysis we already have, so it
                // shows immediately. Keep the spinner up until that page replaces this
                // one: turning it off here made the form look finished while the
                // navigation was still under way.
                if (data.originalLanguage && data.sentenceId) {
                    if (!imagePreview) clearWaitingSentenceIf(text);
                    // The chime plays on the result page once the breakdown shows.
                    setOpening(true);
                    rememberSentence({
                        analysis: data.message.analysis,
                        sentenceId: data.sentenceId,
                        publicId: data.publicId || null,
                        originalLanguage: data.originalLanguage,
                        translationLanguage: data.translationLanguage,
                        voice1Key: data.voice1Key || null,
                        voice2Key: data.voice2Key || null,
                        voice1SlowKey: data.voice1SlowKey || null,
                        voice2SlowKey: data.voice2SlowKey || null,
                    });
                    router.push(sentenceHref(data));
                    // Safety net in case the navigation never lands.
                    setTimeout(() => {
                        setLoading(false);
                        setOpening(false);
                        setIsProcessingImage(false);
                    }, 20000);
                    return;
                }
                playFinishedSound();
            } else {
                const reason = data.message.error?.type || 'other';
                // English or romanized input in the Korean box: offer "How do I say" instead.
                const sayItInstead = !translationMode && !imagePreview && canSayItInstead(language, text, reason);
                track('analyze_error', {
                    reason,
                    script: imagePreview ? 'image' : inputScript(text),
                    length: lengthBucket(text),
                    translate: translationMode ? 1 : 0,
                    sayItInstead: sayItInstead ? 1 : 0,
                });
                setError({
                    type: reason,
                    message: data.message.error?.message,
                    sayItInstead
                });
            }

            setLoading(false);
            setIsProcessingImage(false);
        } catch (error) {
            console.error('Error:', error);
            track('analyze_error', { reason: error.name === 'AbortError' ? 'timeout' : 'server' });
            if (error.name === 'AbortError') {
                setError({
                    type: 'timeout',
                    message: t('sentenceForm.errors.timeout')
                });
            } else {
                setError({
                    type: 'server',
                    message: t('sentenceForm.errors.server')
                });
            }
            setLoading(false);
            setIsProcessingImage(false);
        }
    };
    
    const sayItInstead = () => {
        track('say_it_instead_click', { language });
        setError(null);
        setTranslationMode(true);
        setAutoRun(true);
    };

    const getErrorMessage = (error) => {
        if (!error) return '';
        
        switch (error.type) {
            case 'empty':
                return t('sentenceForm.errors.empty');
            case 'timeout':
                return error.message || t('sentenceForm.errors.timeout');
            case 'server':
                return error.message || t('sentenceForm.errors.server');
            case 'file_too_large':
                return error.message || t('sentenceForm.errors.file_too_large');
            case 'invalid_file':
                return error.message || t('sentenceForm.errors.invalid_file');
            case 'image_processing':
                return error.message || t('sentenceForm.errors.image_processing');
            case 'rate_limit_exceeded':
                return error.message || t('sentenceForm.errors.rate_limit_exceeded');
            case 'signup_required':
                return error.message;
            case 'rate_limit_notification':
                return error.notification?.message || '';
            case 'purchased_analysis_used':
                return error.message || t('sentenceForm.errors.purchased_analysis_used');
            default:
                return error.message || t('sentenceForm.errors.unknown');
        }
    };

    function isDark(theme) {
        const darkThemes = ['dark', 'miku', 'lizard', 'forest', 'edo', 'midnight', 'ocean', 'matrix', 'aurora'];
        return darkThemes.includes(theme);
    }

    return (
        <>
            <div className={styles.analyzeHeader}>
                <div className={styles.analyzeHello}>
                    <Mascot pose="point" size={84} motion="bob" />
                    <div className={styles.analyzeBubble}>
                        <span className={styles.stageTag}>Read</span>
                        <h1 className={styles.analyzeTitle}>
                            {translationMode ? t('sentenceForm.howDoISay') : t('sentenceForm.gotASentence')}
                        </h1>
                    </div>
                </div>
                <div className={styles.analyzeControls}>
                    <div className={styles.modeToggle} role="tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={!translationMode}
                            className={!translationMode ? styles.modeActive : ''}
                            onClick={() => setTranslationMode(false)}>
                            Analyze
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={translationMode}
                            className={translationMode ? styles.modeActive : ''}
                            onClick={() => setTranslationMode(true)}>
                            Translate
                        </button>
                    </div>
                    <LanguageSwitcher />
                </div>
            </div>

            {imagePreview && (
                <div className={styles.imagePreviewContainer}>
                    <img src={imagePreview} alt="Uploaded" className={styles.imagePreview} />
                    <button 
                        className={styles.clearImageButton}
                        onClick={clearImage}
                        aria-label="Clear image"
                    >
                        <MaterialSymbolsCancel />
                    </button>
                    {isProcessingImage && (
                        <div className={styles.processingOverlay}>
                            <SvgSpinnersRingResize />
                            <p>{t('sentenceForm.processing_image')}</p>
                        </div>
                    )}
                </div>
            )}

            <div className={`${styles.formContainer} ${analysis ? styles.formContainerWithAnalysis : ''}`}>
                
                <form onSubmit={handleSubmit} className={styles.form}>
                    <div className={styles.textInputContainer}>
                        <TextInput
                            language={translationMode ? nativeLanguage : language}
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            placeholder={imagePreview ? '' : (translationMode ? getNativePlaceholder() : getLocalizedPlaceholder())}
                            variant="large"
                            maxLength={200}
                            onPaste={handlePaste}
                            disabled={!!imagePreview}
                            inputRef={textInputRef}
                        />
                        {imagePreview && (
                            <div className={styles.textInputOverlay}>
                                <p>{t('sentenceForm.text_disabled_with_image')}</p>
                            </div>
                        )}
                    </div>
                    {
                        translationMode && (  
                            <div className={styles.textInputContainer}>
                                <TextInput
                                    language={nativeLanguage}
                                    value={textContext}
                                    maxLength={200}
                                    onChange={(e) => setTextContext(e.target.value)}
                                    placeholder={getContextPlaceholder()}
                                    variant="large"
                                    onPaste={null}
                                />
                            </div>
                        )
                    }
                    <div className={styles.buttonsContainer}>
                        <input
                            type="file"
                            ref={fileInputRef}
                            accept="image/*"
                            onChange={handleFileUpload}
                            className={styles.fileInput}
                        />
                        <input
                            type="file"
                            ref={cameraInputRef}
                            accept="image/*"
                            capture="environment"
                            onChange={handleCameraFile}
                            className={styles.fileInput}
                        />
                        <Button 
                            type="button" 
                            onClick={triggerFileInput}
                            disabled={loading || isProcessingImage}
                            variant="secondary"
                            className={styles.uploadButton}
                            aria-label={t('sentenceForm.camera.upload')}
                            title={t('sentenceForm.camera.upload')}
                        >
                            <Upload />
                        </Button>
                        {cameraMode && (
                            <Button
                                type="button"
                                onClick={openCamera}
                                disabled={loading || isProcessingImage}
                                variant="secondary"
                                className={styles.uploadButton}
                                aria-label={t('sentenceForm.camera.open')}
                                title={t('sentenceForm.camera.open')}
                            >
                                <Camera />
                            </Button>
                        )}
                        <Button 
                            type="submit" 
                            disabled={loading || isProcessingImage}
                            variant="primary"
                            className={styles.analyzeButton}
                        >
                            {loading ? t('sentenceForm.analyzing') : t('sentenceForm.analyze')}
                        </Button>
                    </div>
                </form>
            </div>
            <CameraCapture
                open={webcamOpen}
                onClose={() => setWebcamOpen(false)}
                onCapture={handleWebcamCapture}
                onUnavailable={handleWebcamUnavailable}
                maxBytes={MAX_IMAGE_SIZE}
                t={t} />
            {
                !error && loading && streamPreview && (
                    <StreamingPreview analysis={streamPreview} language={language} original={text}
                        status={opening ? t('sentenceForm.opening') : null} />
                )
            }
            {
                !error && loading && !streamPreview && (
                    <div className={styles.loading} role="status">
                        <Mascot pose="cards" size={64} motion="bob" />
                        <div className={`${styles.loadingText} ${styles.fadeTransition}`}>
                            {opening ? t('sentenceForm.opening') : loadingMessages[loadingMessageIndex]}
                        </div>
                    </div>
                )
            }
            {
                error && (
                    <div className={error.type === 'purchased_analysis_used' ? styles.infoMessage : styles.error}>
                        {getErrorMessage(error)}
                        {error.sayItInstead && (
                            <div className={styles.errorAction}>
                                <span>{t('sentenceForm.sayItInstead.prompt', { language: t(`languages.${supportedAnalysisLanguages[language]}`) })}</span>
                                <button type="button" onClick={sayItInstead}>
                                    {t('sentenceForm.sayItInstead.button', { language: t(`languages.${supportedAnalysisLanguages[language]}`) })}
                                </button>
                            </div>
                        )}
                    </div>
                )
            }
        </>
    )
}

export default SentenceForm;
