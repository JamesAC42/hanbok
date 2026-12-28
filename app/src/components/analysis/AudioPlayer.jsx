'use client';
import { useState, useEffect, useRef } from 'react';

import { MaterialSymbolsPlayArrowRounded } from '@/components/icons/Play';
import { MaterialSymbolsPause } from '@/components/icons/Pause';
import { MaterialSymbolsArrowCircleRightRounded } from '@/components/icons/RightArrow';
import Image from 'next/image';
import { SvgSpinnersRingResize } from '@/components/icons/RingSpin';
import { MaterialSymbolsTurtle } from '@/components/icons/Turtle';

import styles from '@/styles/components/sentenceanalyzer/audioplayerslim.module.scss';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import Link from 'next/link';
import Mascot from '@/components/Mascot';
import { prefersSlow, setPrefersSlow } from '@/lib/audioSpeed';
import { setClip } from '@/lib/audioClip';
import { track } from '@/lib/analytics';

const AudioPlayer = ({ sentenceId, voice1, voice2, voice1Slow, voice2Slow, isLyric }) => {

    const { t } = useLanguage();
    const [activeSpeaker, setActiveSpeaker] = useState(1);
    const [isPlaying, setIsPlaying] = useState(false);

    const [loadingAudio, setLoadingAudio] = useState(false);
    const [loadingSlowAudio, setLoadingSlowAudio] = useState(false);
    // While new links are on their way (busy), and for 2 seconds after, so a
    // clip that keeps failing doesn't ask again and again
    const refresh = useRef({ busy: false, paused: null });

    const [voices, setVoices] = useState({});
    const [playbackMode, setPlaybackMode] = useState('normal');
    const [audioErrorCode, setAudioErrorCode] = useState(null);
    const [autoRequested, setAutoRequested] = useState(false);
    // Set when the server says this sentence's audio files are gone; we then make them again.
    const [audioGone, setAudioGone] = useState(false);
    const [popupType, setPopupType] = useState(null);

    const { user, decrementRemainingAudioGenerations } = useAuth();
    // Signed-in learners who turned Slow on before start in Slow (lib/audioSpeed).
    // After mount, so a server-drawn page matches its first render.
    useEffect(() => {
      if (user && prefersSlow()) setPlaybackMode('slow');
    }, [user?.userId]);

    const [showPopup, setShowPopup] = useState(false);
    // Listen was tapped before its clip was there: play once it arrives
    const playWhenReady = useRef(false);

    const [audioRefs] = useState({
      voice1: typeof Audio !== 'undefined' ? new Audio() : null,
      voice2: typeof Audio !== 'undefined' ? new Audio() : null
    });

    useEffect(() => {
      setVoices(prev => ({
        ...prev,
        ...(voice1 !== undefined ? { voice1 } : {}),
        ...(voice2 !== undefined ? { voice2 } : {}),
        ...(voice1Slow !== undefined ? { voice1Slow } : {}),
        ...(voice2Slow !== undefined ? { voice2Slow } : {})
      }));
    }, [voice1, voice2, voice1Slow, voice2Slow]);

    useEffect(() => {
      setAudioErrorCode(null);
      setShowPopup(false);
      setPopupType(null);
      setAutoRequested(false);
      playWhenReady.current = false;
    }, [sentenceId]);

    const isSlowMode = playbackMode === 'slow';
    const hasNormalAudio = !!(voices?.voice1 && voices?.voice2);
    const hasSlowAudio = !!(voices?.voice1Slow && voices?.voice2Slow);
    const hasActiveAudio = isSlowMode ? hasSlowAudio : hasNormalAudio;
    const isQuotaBlocked = audioErrorCode === 'AUDIO_QUOTA_EXCEEDED';
    const isLengthBlocked = audioErrorCode === 'AUDIO_PREMIUM_LENGTH_REQUIRED';
    const isGenerationFailed = audioErrorCode === 'GENERATION_FAILED';

    const getActiveVoices = () => isSlowMode
      ? { voice1: voices.voice1Slow, voice2: voices.voice2Slow }
      : { voice1: voices.voice1, voice2: voices.voice2 };

    const handlePlayPause = () => {
      if (isSlowMode && loadingSlowAudio) {
        return;
      }

      if (isSlowMode && !hasSlowAudio) {
        refreshAudioUrls('slow', { thenPlay: true });
        return;
      }

      if (!hasActiveAudio) {
        return;
      }

      const activeAudio = activeSpeaker === 1 ? audioRefs.voice1 : audioRefs.voice2;
      const inactiveAudio = activeSpeaker === 1 ? audioRefs.voice2 : audioRefs.voice1;

      if (isPlaying) {
        activeAudio?.pause();
        setIsPlaying(false);
      } else {
        inactiveAudio?.pause();
        startPlaying(activeAudio);
      }
    };

    const startPlaying = (audio) => {
      if (!audio) return;
      setIsPlaying(true);
      audio.play().catch(error => {
        // Replaced by another play or pause: whatever did that set the button
        if (error.name === 'AbortError') return;
        setIsPlaying(false);
        // Check if the error is due to an expired URL (NotSupportedError or network error)
        if (error.name === 'NotSupportedError' || error.name === 'NetworkError') {
          refreshAudioUrls(playbackMode, { thenPlay: true });
        }
      });
    };

    const refreshAudioUrls = (variant = playbackMode, { thenPlay = false } = {}) => {
      const id = sentenceId;
      const isSlowRequest = variant === 'slow';
      if (refresh.current.busy) {
        if (thenPlay) playWhenReady.current = true;
        return true;
      }
      if (!id || refresh.current.paused === variant || loadingAudio || loadingSlowAudio) return false;
      
      refresh.current = { busy: true, paused: null };
      playWhenReady.current = thenPlay;
      if (isSlowRequest) {
        setLoadingSlowAudio(true);
      } else {
        setLoadingAudio(true);
      }
      
      console.log('Refreshing audio URLs for sentence:', id, 'variant:', variant);
      
      fetch(`/api/audio-url/${id}${isSlowRequest ? '?variant=slow' : ''}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      })
      .then(async response => ({
        ok: response.ok,
        status: response.status,
        data: await response.json()
      }))
      .then(({ ok, data }) => {
        if (!ok) playWhenReady.current = false;

        if (!ok && data?.code === 'SLOW_AUDIO_LOGIN_REQUIRED') {
          setAudioErrorCode(data.code);
          setPopupType('slow-login');
          setShowPopup(true);
          setPlaybackMode('normal');
          setIsPlaying(false);
          return;
        }

        if (!ok && data?.code === 'AUDIO_PREMIUM_LENGTH_REQUIRED') {
          setAudioErrorCode(data.code);
          setPopupType('length-limit');
          setShowPopup(true);
          setPlaybackMode('normal');
          setVoices(prev => ({
            ...prev,
            voice1: null,
            voice2: null,
            voice1Slow: null,
            voice2Slow: null
          }));
          setIsPlaying(false);
          return;
        }

        if (data.voice1 && data.voice2) {
          // We got fresh URLs, update them
          console.log('Received fresh audio URLs');
          setVoices(prev => ({
            ...prev,
            ...(isSlowRequest ? {
              voice1Slow: data.voice1,
              voice2Slow: data.voice2
            } : {
              voice1: data.voice1,
              voice2: data.voice2
            })
          }));
          
        } else {
          // No valid URLs: the stored audio files are gone, so make new ones
          console.log('No valid URLs returned, keys have been cleared on the server');
          if (!isSlowRequest) setAudioGone(true);
          else playWhenReady.current = false;
          setVoices(prev => ({
            ...prev,
            ...(isSlowRequest ? {
              voice1Slow: null,
              voice2Slow: null
            } : {
              voice1: null,
              voice2: null
            })
          }));
          setIsPlaying(false);
        }
      })
      .catch(() => {
        playWhenReady.current = false;
        setIsPlaying(false);
      })
      .finally(() => {
        if (isSlowRequest) {
          setLoadingSlowAudio(false);
        } else {
          setLoadingAudio(false);
        }
        // Reset the refreshing flag after a delay to prevent rapid consecutive calls
        refresh.current = { busy: false, paused: variant };
        setTimeout(() => {
          if (refresh.current.paused === variant) refresh.current.paused = null;
        }, 2000);
      });
      return true;
    };
  
    const shouldLock = () => {
      return !hasNormalAudio || isQuotaBlocked || loadingAudio;
    }

    const handleSpeakerSwitch = () => {
      if (isSlowMode && loadingSlowAudio) {
        return;
      }

      if (!hasActiveAudio) {
        if (isSlowMode && hasNormalAudio && !hasSlowAudio) {
          refreshAudioUrls('slow');
        }
        return;
      }
      audioRefs.voice1?.pause();
      audioRefs.voice2?.pause();
      setIsPlaying(false);
      setActiveSpeaker(activeSpeaker === 1 ? 2 : 1);
    };

    const generateAudio = async () => {
      if (!sentenceId || loadingAudio) {
        return;
      }

      setAudioErrorCode(null);
      setShowPopup(false);
      setPopupType(null);
      setLoadingAudio(true);  
      try {
        const response = await fetch(`/api/sentences/${sentenceId}/generate-audio`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          }
        });

        const data = await response.json();

        if (response.ok && data.success) {
          setVoices({
            voice1: data.voice1, 
            voice2: data.voice2,
            voice1Slow: data.voice1Slow,
            voice2Slow: data.voice2Slow
          });

          if(data.generated && user && (user.tier === 0 || user.tier === 1)) {
            decrementRemainingAudioGenerations();
          }
          return true;
        }

        if (data.code === 'AUDIO_QUOTA_EXCEEDED') {
          setAudioErrorCode(data.code);
          setPopupType('quota');
          setShowPopup(true);
        } else if (data.code === 'AUDIO_PREMIUM_LENGTH_REQUIRED') {
          setAudioErrorCode(data.code);
          setPopupType('length-limit');
          setShowPopup(true);
        } else {
          setAudioErrorCode('GENERATION_FAILED');
        }
        playWhenReady.current = false;
        return false;
      } catch (error) {
        console.error('Error generating audio', error);
        setAudioErrorCode('GENERATION_FAILED');
        playWhenReady.current = false;
        return false;
      } finally {
        setLoadingAudio(false);
      }
    }

    useEffect(() => {
      if (!sentenceId || hasNormalAudio || loadingAudio || autoRequested || (voice1 && voice2)) {
        return;
      }
      setAutoRequested(true);
      generateAudio();
    }, [sentenceId, hasNormalAudio, loadingAudio, autoRequested, voice1, voice2]);
    
    useEffect(() => {
      if (!audioGone || loadingAudio || hasNormalAudio) return;
      setAudioGone(false);
      generateAudio();
    }, [audioGone, loadingAudio, hasNormalAudio]);

    const handleAudioLock = () => {
      if(loadingAudio || loadingSlowAudio) {
        return;
      }

      if (isQuotaBlocked) {
        setShowPopup(true);
        return;
      }

      if (isLengthBlocked) {
        setPopupType('length-limit');
        setShowPopup(true);
        return;
      }

      generateAudio();
    }

    const togglePlaybackMode = () => {
      if (shouldLock()) {
        handleAudioLock();
        return;
      }

      if (!user && !isSlowMode) {
        setAudioErrorCode('SLOW_AUDIO_LOGIN_REQUIRED');
        setPopupType('slow-login');
        setShowPopup(true);
        return;
      }

      audioRefs.voice1?.pause();
      audioRefs.voice2?.pause();
      setIsPlaying(false);

      playWhenReady.current = false;
      setPrefersSlow(!isSlowMode);
      track('audio_speed', { slow: isSlowMode ? 0 : 1, where: 'breakdown' });
      if (isSlowMode) {
        setPlaybackMode('normal');
      } else {
        setPlaybackMode('slow');
        if (hasNormalAudio && !hasSlowAudio) {
          refreshAudioUrls('slow');
        }
      }
    };

    useEffect(() => {
      audioRefs.voice1?.pause();
      audioRefs.voice2?.pause();
      setIsPlaying(false);
    }, [playbackMode]);

    // Runs only when the clips change. It used to run on every loading flag
    // too, which set the same link again and cut off a clip mid-sentence.
    useEffect(() => {
      const activeVoices = getActiveVoices();
      const active = activeSpeaker === 1 ? 'voice1' : 'voice2';
      const swapped = {
        voice1: setClip(audioRefs.voice1, activeVoices.voice1),
        voice2: setClip(audioRefs.voice2, activeVoices.voice2)
      };
      if (!activeVoices[active]) return;
      if (playWhenReady.current || (isPlaying && swapped[active])) {
        playWhenReady.current = false;
        startPlaying(audioRefs[active]);
      }
    }, [voices, playbackMode]);

    // A clip that won't load usually has an expired link: get a new one. Set
    // on every render so the handlers see the current speed and speaker.
    useEffect(() => {
      ['voice1', 'voice2'].forEach((voice, index) => {
        if (!audioRefs[voice]) return;
        audioRefs[voice].onerror = () => {
          if (!refreshAudioUrls(playbackMode) && activeSpeaker === index + 1) setIsPlaying(false);
        };
      });
    });
  
    useEffect(() => {
      const handleAudioEnded = () => {
        setIsPlaying(false);
      };
  
      audioRefs.voice1?.addEventListener('ended', handleAudioEnded);
      audioRefs.voice2?.addEventListener('ended', handleAudioEnded);
  
      return () => {
        audioRefs.voice1?.removeEventListener('ended', handleAudioEnded);
        audioRefs.voice2?.removeEventListener('ended', handleAudioEnded);
        
        // Remove error event listeners
        if (audioRefs.voice1) audioRefs.voice1.onerror = null;
        if (audioRefs.voice2) audioRefs.voice2.onerror = null;
      };
    }, []);

    const previewVoices = getActiveVoices();
    const generationFailedTitle = t('audioPlayer.generationFailed') === 'audioPlayer.generationFailed'
      ? 'Audio could not be generated. Tap to try again.'
      : t('audioPlayer.generationFailed');
    const slowLoginTitle = t('audioPlayer.slowLoginRequired.title') === 'audioPlayer.slowLoginRequired.title'
      ? 'Sign in to listen to slow audio.'
      : t('audioPlayer.slowLoginRequired.title');
    const slowLoginCta = t('audioPlayer.slowLoginRequired.cta') === 'audioPlayer.slowLoginRequired.cta'
      ? 'Sign In'
      : t('audioPlayer.slowLoginRequired.cta');
    const lengthLimitTitle = t('audioPlayer.lengthLimit.title') === 'audioPlayer.lengthLimit.title'
      ? 'Audio for sentences over 50 characters is a paid feature.'
      : t('audioPlayer.lengthLimit.title');
    const lengthLimitCta = t('audioPlayer.lengthLimit.cta') === 'audioPlayer.lengthLimit.cta'
      ? 'View Plans'
      : t('audioPlayer.lengthLimit.cta');
    const popupTitle = popupType === 'slow-login'
      ? slowLoginTitle
      : popupType === 'length-limit'
        ? lengthLimitTitle
        : t('audioPlayer.noCredits.title');
    const popupCta = popupType === 'slow-login'
      ? slowLoginCta
      : popupType === 'length-limit'
        ? lengthLimitCta
        : t('audioPlayer.noCredits.cta');
    const popupHref = popupType === 'slow-login' ? '/login' : '/pricing';

    return (
        <div className={styles.audioPlayerWrapper}>
          <div className={styles.audioPlayers}>
            <audio controls>
              {previewVoices?.voice1 && (
                <source src={previewVoices.voice1} type="audio/mpeg" />
              )}
              Your browser does not support the audio element.
            </audio>
            <audio controls>
              {previewVoices?.voice2 && (
                <source src={previewVoices.voice2} type="audio/mpeg" />
              )}
              Your browser does not support the audio element.
            </audio>
          </div>
          <div className={`${styles.slimPlayer} ${shouldLock() ? styles.locked : ''}`}>
            {shouldLock() ? (
              <button
                className={styles.playButton}
                onClick={() => handleAudioLock()}
                disabled={loadingAudio}
              >
                {loadingAudio ? <SvgSpinnersRingResize /> : <MaterialSymbolsPlayArrowRounded />}
                {/* Keep the button label short; the note below explains a lock. */}
                <span title={isQuotaBlocked ? t('audioPlayer.noCredits.title') : isLengthBlocked ? lengthLimitTitle : isGenerationFailed ? generationFailedTitle : undefined}>
                  {(isGenerationFailed && !loadingAudio)
                    ? t('audioPlayer.tryAgain', 'Try audio again')
                    : (loadingAudio ? t('audioPlayer.generating') : t('audioPlayer.playAudio'))}
                </span>
              </button>
            ) : (
              <button
                className={`${styles.playButton} ${isPlaying ? styles.playing : ''}`}
                onClick={handlePlayPause}
                disabled={isSlowMode && loadingSlowAudio}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <MaterialSymbolsPause /> : <MaterialSymbolsPlayArrowRounded />}
                <span>{isPlaying ? 'Pause' : 'Listen'}</span>
              </button>
            )}

            <button
              onClick={handleSpeakerSwitch}
              className={styles.voiceToggle}
              disabled={shouldLock()}
              title="Switch voice"
              aria-label={`${activeSpeaker === 1 ? 'Voice 1' : 'Voice 2'}, switch voice`}
            >
              <span className={styles.voiceAvatar}>
                <Image
                  src={activeSpeaker === 1 ? '/images/speakers/female.png' : '/images/speakers/male.png'}
                  alt={activeSpeaker === 1 ? t('audioPlayer.speakerImages.female') : t('audioPlayer.speakerImages.male')}
                  width={64}
                  height={64}
                />
              </span>
              <span className={styles.voiceLabel}>{activeSpeaker === 1 ? 'Voice 1' : 'Voice 2'}</span>
            </button>

            {/* Says "Slow" in both states and lights up while on: a "1x"
                label hid that slow audio exists at all. */}
            <button
              className={`${styles.speedToggle} ${isSlowMode ? styles.active : ''}`}
              onClick={togglePlaybackMode}
              disabled={shouldLock() || loadingSlowAudio}
              aria-pressed={isSlowMode}
              title={isSlowMode ? t('audioPlayer.slowOn', 'Slow speed is on (0.7x) and stays on. Tap for normal speed.') : t('audioPlayer.slowOff', 'Play at slow speed (0.7x)')}
            >
              {isSlowMode && loadingSlowAudio ? <SvgSpinnersRingResize /> : <MaterialSymbolsTurtle />}
              <span>{t('audioPlayer.slow', 'Slow')}</span>
            </button>
          </div>

          {
            showPopup && (
              <div className={styles.audioPlayerLockedPopup} role="status">
                <Mascot pose={popupType === 'slow-login' ? 'wave' : 'think'} size={56} className={styles.popupMascot} />
                <div className={styles.popupBody}>
                  <p>{popupTitle}</p>
                  <Link
                    href={popupHref}
                    className={popupType === 'slow-login' ? styles.popupSignIn : styles.popupUpgrade}
                  >
                    <span>{popupCta}</span>
                    <MaterialSymbolsArrowCircleRightRounded />
                  </Link>
                </div>
                <button
                  type="button"
                  className={styles.popupClose}
                  onClick={() => setShowPopup(false)}
                  aria-label={t('common.close')}
                >
                  ×
                </button>
              </div>
            )
          }
        </div>
    )
}

// Every caller passes sentenceId, so this no longer reads ?id= from the URL.
// That also drops the Suspense boundary useSearchParams needed: on a
// server-drawn breakdown React sent the player after the page and showed it
// 300 ms later, pushing the words down.
export default AudioPlayer;
