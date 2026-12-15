'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import styles from '../../../styles/pages/lyrics.module.scss';
import al from '@/styles/pages/adlanding.module.scss';
import Analysis from '@/components/analysis/Analysis';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supportedLanguages } from '@/translations';
import Link from 'next/link';
import ContentPage from '@/components/ContentPage';
import Dashboard from '@/components/Dashboard';
import Footer from '@/components/Footer';
import Mascot from '@/components/Mascot';

import { MaterialSymbolsRightPanelClose } from '@/components/icons/RightPanelClose';
import { MingcuteDownFill } from '@/components/icons/DownCarat';
import { LineMdTwitterX } from '@/components/icons/Twitter';
import { LineMdEmail } from '@/components/icons/Email';
import { IcTwotoneDiscord } from '@/components/icons/DiscordIcon';
import { MaterialSymbolsPublishRounded } from '@/components/icons/Publish';
import { BasilEyeSolid } from '@/components/icons/Eye';
import { MaterialSymbolsArrowBackRounded } from '@/components/icons/ArrowBack';
import { MaterialSymbolsChatBubbleOutline } from '@/components/icons/ChatBubble';
import { MaterialSymbolsFavorite, MaterialSymbolsFavoriteOutline } from '@/components/icons/Favorite';
import LyricComments from '@/components/lyrics/LyricComments';
import HeroArtPreload from '@/components/adlanding/HeroArtPreload';
import PasteBox from '@/components/adlanding/PasteBox';
import SignUpLine from '@/components/adlanding/SignUpLine';
import VideoFacade from '@/components/lyrics/VideoFacade';
import { youtubeVideoId } from '@/lib/lyricVideo';
import LyricTryCard from '@/components/lyrics/LyricTryCard';
import { track } from '@/lib/analytics';
import { recordLyricView } from '@/lib/lyricView';

// Signed-in readers get the app shell; everyone else, including the first
// render while auth loads, gets the public page with its painted header. That
// first render is the server HTML Google visitors get, so the header and hero
// are in it from the start (see components/learn/LearnShell.jsx for why).

// initialLyric is the English-translation lyric the server page fetched, so the
// first render already has the song instead of a loading card.
// 'korean' -> 'Korean' ('chineseTraditional' reads as Chinese).
const langLabel = (code) => {
    const name = supportedLanguages[code] || code || '';
    if (name === 'chineseTraditional') return 'Chinese';
    return name.charAt(0).toUpperCase() + name.slice(1);
};

// publicExtras: server-rendered reviews + closing call to action, shown to signed-out visitors.
// about / moreSongs: server-rendered "About the song" and "More songs" blocks.
// quiz: the five-question song quiz (components/lyrics/SongQuiz), right after the lyrics.
const LyricPageClient = ({ initialLyric = null, studyNotes = null, quiz = null, about = null, moreSongs = null, publicExtras = null }) => {
    const { t } = useLanguage();
    const { user } = useAuth();
    const isPublic = !user;
    const Shell = user ? Dashboard : ContentPage;
    const { lyricId } = useParams();
    const [lyric, setLyric] = useState(initialLyric);
    const [loading, setLoading] = useState(!initialLyric);
    // The server already fetched the English version. The view is recorded
    // once from the browser, not by that read.
    const skipInitialFetch = useRef(!!initialLyric);
    const [error, setError] = useState(null);
    const [selectedLanguage, setSelectedLanguage] = useState('en');
    const [activeAnalysisIndex, setActiveAnalysisIndex] = useState(null);
    const [hoveredLineGroup, setHoveredLineGroup] = useState(null);
    const lyricsTextRef = useRef(null);
    const linesOpened = useRef(0);

    const [closingAnalysis, setClosingAnalysis] = useState(false);
    const [shareTooltipVisible, setShareTooltipVisible] = useState(false);

    const [activeView, setActiveView] = useState('original');
    const [isFavorited, setIsFavorited] = useState(false);
    const [favoritesLoading, setFavoritesLoading] = useState(false);

    useEffect(() => {
        if (lyric?.lyricId) recordLyricView(lyric.lyricId);
    }, [lyric?.lyricId]);

    useEffect(() => {
        if (skipInitialFetch.current && selectedLanguage === 'en') {
            skipInitialFetch.current = false;
            return;
        }
        skipInitialFetch.current = false;
        const fetchLyricData = async () => {
            try {
                setLoading(true);
                const response = await fetch(`/api/lyrics/${lyricId}?language=${selectedLanguage}`);
                
                if (!response.ok) {
                    throw new Error('Failed to fetch lyric data');
                }
                
                const data = await response.json();
                
                if (!data.success) {
                    throw new Error(data.message || 'Error fetching lyric data');
                }
                
                setLyric(data.lyric);
                setError(null);
                // Reset active analysis when loading new lyrics
                setActiveAnalysisIndex(null);
            } catch (err) {
                console.error('Error fetching lyric:', err);
                setError(err.message || 'Failed to load lyric');
            } finally {
                setLoading(false);
            }
        };
        
        if (lyricId) {
            fetchLyricData();
        }
    }, [lyricId, selectedLanguage]);

    useEffect(() => {
        // Check if lyric is favorited when user or lyricId changes
        if (user && lyricId) {
            checkFavoriteStatus();
        } else {
            setIsFavorited(false);
        }
    }, [user, lyricId]);

    useEffect(() => {
        // Listen for comment events to update the comment count
        const handleCommentAdded = () => {
            if (lyric) {
                setLyric(prev => ({
                    ...prev,
                    commentCount: (prev.commentCount || 0) + 1
                }));
            }
        };

        const handleCommentDeleted = () => {
            if (lyric) {
                setLyric(prev => ({
                    ...prev,
                    commentCount: Math.max((prev.commentCount || 0) - 1, 0)
                }));
            }
        };

        window.addEventListener('commentAdded', handleCommentAdded);
        window.addEventListener('commentDeleted', handleCommentDeleted);

        return () => {
            window.removeEventListener('commentAdded', handleCommentAdded);
            window.removeEventListener('commentDeleted', handleCommentDeleted);
        };
    }, [lyric]);

    useEffect(() => {
        // Hide share tooltip after 3 seconds
        if (shareTooltipVisible) {
            const timer = setTimeout(() => {
                setShareTooltipVisible(false);
            }, 3000);
            return () => clearTimeout(timer);
        }
    }, [shareTooltipVisible]);

    const handleLanguageChange = (language) => {
        setSelectedLanguage(language);
    };

    const capitalize = (str) => {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    const closeAnalysis = () => {
        setClosingAnalysis(true);
        setTimeout(() => {
            setClosingAnalysis(false);
            setActiveAnalysisIndex(null);
        }, 200);
    }

    const handleTwitterShare = () => {
        if (!lyric) return;
        
        const text = `Learning ${capitalize(supportedLanguages[lyric.language])} with "${lyric.title}" by ${lyric.artist || 'Unknown'}`;
        const url = window.location.href;
        
        window.open(
            `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
            '_blank'
        );
    };

    const handleEmailShare = () => {
        if (!lyric) return;
        
        const subject = `Check out these ${capitalize(supportedLanguages[lyric.language])} lyrics: ${lyric.title}`;
        const body = `I found these ${capitalize(supportedLanguages[lyric.language])} lyrics that might interest you:\n\n${lyric.title} by ${lyric.artist || 'Unknown'}\n\nCheck it out here: ${window.location.href}`;
        
        window.open(
            `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
            '_blank'
        );
    };

    const handleDiscordShare = () => {
        if (!lyric) return;
        
        // Copy a formatted message for Discord
        const message = `**${lyric.title}** by ${lyric.artist || 'Unknown'} - ${capitalize(supportedLanguages[lyric.language])} lyrics: ${window.location.href}`;
        
        navigator.clipboard.writeText(message)
            .then(() => {
                setShareTooltipVisible(true);
            })
            .catch(err => console.error('Could not copy text: ', err));
    };

    const handleCopyLink = () => {
        navigator.clipboard.writeText(window.location.href)
            .then(() => {
                setShareTooltipVisible(true);
            })
            .catch(err => console.error('Could not copy text: ', err));
    };

    const checkFavoriteStatus = async () => {
        try {
            const response = await fetch(`/api/lyrics/${lyricId}/favorited`, {
                credentials: 'include'
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    setIsFavorited(data.isFavorited);
                }
            }
        } catch (error) {
            console.error('Error checking favorite status:', error);
        }
    };

    const handleFavoriteToggle = async () => {
        if (!user) {
            // Redirect to login if not authenticated
            window.location.href = '/login';
            return;
        }

        try {
            setFavoritesLoading(true);
            
            const method = isFavorited ? 'DELETE' : 'POST';
            const response = await fetch(`/api/lyrics/favorites/${lyricId}`, {
                method,
                credentials: 'include'
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    setIsFavorited(data.isFavorited);
                }
            }
        } catch (error) {
            console.error('Error toggling favorite:', error);
        } finally {
            setFavoritesLoading(false);
        }
    };

    // Prepare the lyrics text with line numbers and highlighting
    const renderLyricsWithHighlighting = () => {
        if (!lyric?.lyricsText) return null;

        const lines = lyric.lyricsText.split('\n');
        const analysisGroups = lyric.analysis?.analysisData || [];
        
        // Create a map of content line numbers to their analysis group index
        const lineToGroupMap = {};
        // Create a map of line indices to their translation
        const lineToTranslationMap = {};
        // Track which lines in a group should display the translation (only first line in group)
        const lineIsGroupLeader = {};
        // Track original sentences for lines that don't have translations
        const lineToOriginalMap = {};
        // Track group boundaries for each line (start and end indices)
        const lineToGroupBoundaries = {};
        
        analysisGroups.forEach((group, index) => {
            // Map line numbers to group index
            if (Array.isArray(group.lines)) {
                // For multi-line groups, mark the first line as the group leader
                if (group.lines.length > 0) {
                    lineIsGroupLeader[group.lines[0]] = true;
                    
                    // Set group boundaries for this group
                    const groupStart = Math.min(...group.lines);
                    const groupEnd = Math.max(...group.lines);
                    group.lines.forEach(lineNum => {
                        lineToGroupBoundaries[lineNum] = {start: groupStart, end: groupEnd};
                    });
                }
                
                group.lines.forEach(lineNum => {
                    lineToGroupMap[lineNum] = index;
                    
                    // Store original text for every line
                    if (group.sentence?.analysis?.sentence?.original) {
                        lineToOriginalMap[lineNum] = group.sentence.analysis.sentence.original;
                    }
                });
            } else {
                lineToGroupMap[group.lines] = index;
                lineIsGroupLeader[group.lines] = true;
                lineToGroupBoundaries[group.lines] = {start: group.lines, end: group.lines};
                
                // Store original text
                if (group.sentence?.analysis?.sentence?.original) {
                    lineToOriginalMap[group.lines] = group.sentence.analysis.sentence.original;
                }
            }
            
            // Store translation for this group if available
            if (group.sentence?.analysis?.sentence?.translation) {
                if (Array.isArray(group.lines) && group.lines.length > 0) {
                    // Only store translation on the first line of the group
                    lineToTranslationMap[group.lines[0]] = group.sentence.analysis.sentence.translation;
                } else {
                    lineToTranslationMap[group.lines] = group.sentence.analysis.sentence.translation;
                }
            }
        });

        // Filter out blank lines and keep track of actual line numbers
        // This maps visual line indices to actual line numbers
        const nonBlankLineMap = {};
        let actualLineCount = 0;
        
        lines.forEach((line, index) => {
            if (line.trim().length > 0) {
                actualLineCount++;
                nonBlankLineMap[index] = actualLineCount;
            }
        });
        
        // Group lines by their analysis group
        // This helps us render translations alongside their corresponding lines
        const groupedLines = [];
        let currentGroup = null;
        let currentGroupIndex = null;
        
        lines.forEach((line, index) => {
            const actualLineNumber = nonBlankLineMap[index] || null;
            const groupIndex = actualLineNumber ? lineToGroupMap[actualLineNumber] : undefined;
            const isBlankLine = line.trim().length === 0;
            
            // Check if this line has no analysis but has content
            const hasNoAnalysis = !isBlankLine && groupIndex === undefined;
            
            // If this is a new group, a blank line, or a line without analysis
            if (groupIndex !== currentGroupIndex || isBlankLine || hasNoAnalysis) {
                // Add the previous group if it exists
                if (currentGroup) {
                    groupedLines.push(currentGroup);
                }
                
                // Start a new group
                currentGroup = {
                    groupIndex,
                    lines: [],
                    translation: null,
                    isBlankLine,
                    hasNoAnalysis
                };
                
                currentGroupIndex = groupIndex;
                
                // Set the translation for this group if it's the first line with analysis
                if (actualLineNumber && lineIsGroupLeader[actualLineNumber]) {
                    currentGroup.translation = lineToTranslationMap[actualLineNumber] || null;
                }
            }
            
            // Add the line to the current group
            currentGroup.lines.push({
                index,
                actualLineNumber,
                text: line,
                isBlankLine
            });
        });
        
        // Add the last group
        if (currentGroup) {
            groupedLines.push(currentGroup);
        }

        return (
            <div className={styles.lyricsGrid}>
                {groupedLines.map((group, groupIdx) => {
                    // Skip rendering empty groups (can happen with consecutive blank lines)
                    if (group.lines.length === 0) return null;
                    
                    // Determine if this group should be highlighted
                    const isHighlighted = 
                        group.groupIndex !== undefined && 
                        (hoveredLineGroup === group.groupIndex || activeAnalysisIndex === group.groupIndex);
                    
                    // Determine if this group should be active (selected)
                    const isActive = group.groupIndex !== undefined && activeAnalysisIndex === group.groupIndex;
                    
                    // For lines without analysis, don't apply highlights or interactions
                    const rowClasses = `
                        ${styles.lyricsRow} 
                        ${group.isBlankLine ? styles.blankRow : ''}
                        ${group.hasNoAnalysis ? styles.noAnalysisRow : ''}
                        ${!group.hasNoAnalysis && isHighlighted ? styles.highlighted : ''}
                        ${!group.hasNoAnalysis && isActive ? styles.active : ''}
                    `;
                    
                    const handleMouseEnter = () => {
                        if (group.groupIndex !== undefined && !group.hasNoAnalysis) {
                            setHoveredLineGroup(group.groupIndex);
                        }
                    };
                    
                    const handleClick = () => {
                        if (group.groupIndex !== undefined && !group.hasNoAnalysis) {
                            setActiveAnalysisIndex(group.groupIndex);
                            linesOpened.current += 1;
                            track('lyric_line_open', { n: linesOpened.current, signedIn: user ? 1 : 0, lang: lyric.language });
                        }
                    };
                    
                    return (
                        <div 
                            key={groupIdx}
                            className={rowClasses}
                            onMouseEnter={handleMouseEnter}
                            onMouseLeave={() => setHoveredLineGroup(null)}
                            onClick={handleClick}
                        >
                            {/* Left column: line numbers and original text */}
                            <div className={`${styles.originalColumn} ${activeView === 'original' ? styles.activeView : ''}`}>
                                {group.lines.map(line => (
                                    <div key={line.index} className={styles.lineWrapper}>
                                        <span className={styles.lineNumber}>
                                            {line.actualLineNumber || ''}
                                        </span>
                                        <span className={styles.lineContent}>
                                            {line.text}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            
                            {/* Right column: translation or duplicated original text */}
                            <div className={`${styles.translationColumn} ${activeView === 'translation' ? styles.activeView : ''}`}>
                                {!group.isBlankLine && (
                                    <span className={styles.translationContent}>
                                        {group.hasNoAnalysis ? 
                                            (group.lines[0]?.text || '') : // Duplicate the text for lines without analysis
                                            (group.translation || (group.groupIndex !== undefined ? '—' : ''))}
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    if (loading) {
        return (
            <Shell>
                <div className={`${styles.lyricsContainer} ${isPublic ? styles.publicPage : ''}`}>
                    <div className={styles.statusCard}>
                        <h1>{t('lyrics.detail.loading')}</h1>
                    </div>
                </div>
            </Shell>
        );
    }

    if (error || !lyric) {
        return (
            <Shell>
                <div className={`${styles.lyricsContainer} ${isPublic ? styles.publicPage : ''}`}>
                    <div className={styles.statusCard}>
                        <Mascot pose="sleep" size={96} />
                        <h1>{error ? t('lyrics.detail.error') : t('lyrics.detail.notFound')}</h1>
                        {error && <p>{error}</p>}
                        <Link href="/lyrics" className={styles.statusButton}>
                            {t('lyrics.detail.back')}
                        </Link>
                    </div>
                </div>
            </Shell>
        );
    }

    // Determine if we have analysis data
    const hasAnalysis = lyric.analysis && lyric.analysis.analysisData && lyric.analysis.analysisData.length > 0;
    const activeAnalysis = hasAnalysis && activeAnalysisIndex !== null 
        ? lyric.analysis.analysisData[activeAnalysisIndex] 
        : null;

    const videoId = youtubeVideoId(lyric.youtubeUrl);
    const langName = langLabel(lyric.language);

    const shareButtons = (
        <div className={styles.shareButtonsContainer}>
            <div className={styles.shareButtons}>
                <button className={`${styles.shareButton} ${styles.twitter}`} onClick={handleTwitterShare}>
                    <LineMdTwitterX />
                    <span>{t('lyrics.detail.share.twitter')}</span>
                </button>
                <button className={`${styles.shareButton} ${styles.email}`} onClick={handleEmailShare}>
                    <LineMdEmail />
                    <span>{t('lyrics.detail.share.email')}</span>
                </button>
                <button className={`${styles.shareButton} ${styles.discord}`} onClick={handleDiscordShare}>
                    <IcTwotoneDiscord />
                    <span>{t('lyrics.detail.share.discord')}</span>
                </button>
                <button className={`${styles.shareButton} ${styles.copy}`} onClick={handleCopyLink}>
                    <MaterialSymbolsPublishRounded />
                    <span>{t('lyrics.detail.share.copyLink')}</span>
                </button>
            </div>
            {shareTooltipVisible && (
                <div className={styles.shareTooltip}>
                    {t('lyrics.detail.share.copied')}
                </div>
            )}
        </div>
    );

    // The lyric sheet. Phones show each line with its English under it.
    const sheet = (
        <div className={`${styles.lyricsText} ${styles.interleaved} ${activeAnalysisIndex !== null ? styles.lyricsTextActive : ''}`}>
            {hasAnalysis && (
                <p className={styles.sheetHint}><b>Tap any line</b> to see every word and the grammar.</p>
            )}
            <div className={styles.columnHeaders}>
                <div className={styles.originalHeader}>{t('lyrics.detail.columns.original')}</div>
                <div className={styles.translationHeader}>{t('lyrics.detail.columns.translation')}</div>
            </div>
            {renderLyricsWithHighlighting()}
        </div>
    );

    const panel = (hasAnalysis && activeAnalysisIndex !== null) && (
        <div className={`${styles.analysisContainer} ${closingAnalysis ? styles.closingAnalysis : ''}`}>
            {activeAnalysis ? (
                <div className={styles.activeAnalysis}>
                    <div onClick={closeAnalysis} className={styles.closeAnalysis}>
                        <div className={styles.closeAnalysisSymbolRight}>
                            <MaterialSymbolsRightPanelClose />
                        </div>
                        <div className={styles.closeAnalysisSymbolDown}>
                            <MingcuteDownFill/>
                        </div>
                        {t('lyrics.detail.analysis.close')}
                    </div>
                    <h3>{t('lyrics.detail.analysis.title')}</h3>
                    <div className={styles.lineNumbers}>
                        {Array.isArray(activeAnalysis.lines)
                            ? t('lyrics.detail.analysis.lines')
                                .replace('{start}', activeAnalysis.lines[0])
                                .replace('{end}', activeAnalysis.lines[activeAnalysis.lines.length - 1])
                            : t('lyrics.detail.analysis.line').replace('{number}', activeAnalysis.lines)}
                    </div>
                    <div className={styles.originalText}>
                        <p>{activeAnalysis.text}</p>
                        {activeAnalysis.sentence?.translation && (
                            <p className={styles.lineTranslation}>{activeAnalysis.sentence.translation}</p>
                        )}
                    </div>
                    {activeAnalysis.sentence?.analysis && (
                        <Analysis
                            analysis={activeAnalysis.sentence.analysis}
                            voice1={activeAnalysis.sentence.voice1Key}
                            voice2={activeAnalysis.sentence.voice2Key}
                            voice1Slow={activeAnalysis.sentence.voice1SlowKey}
                            voice2Slow={activeAnalysis.sentence.voice2SlowKey}
                            originalLanguage={lyric.language}
                            translationLanguage={lyric.analysis.language}
                            showTransition={false}
                            sentenceId={activeAnalysis.sentence.sentenceId}
                            isLyric={true}
                        />
                    )}
                    {isPublic && (
                        <div className={`${al.railCard} ${styles.panelTry}`}>
                            <h2 className={al.railTitle}>Want this for every song you play?</h2>
                            <p className={al.railText}>Paste a line from any {langName} song, show or chat and get the same breakdown.</p>
                            <PasteBox lang={lyric.language} source="lyrics_panel" id="lyrics-try-panel" placeholder={`Paste a ${langName} line`} />
                            <div className={styles.panelAlt}><SignUpLine source="lyrics_panel" /></div>
                        </div>
                    )}
                </div>
            ) : null}
        </div>
    );

    // Visitors (mostly from Google): compact painted header, then the lyrics
    // right away, with the video and a try card beside them on wide screens.
    if (isPublic) {
        return (
            <Shell>
                <header className={`${al.heroBand} ${al.heroBandFlat} ${al.heroBandSong} ${lyric.language === 'ja' ? al.sceneJa : al.sceneKo}`}>
                    <HeroArtPreload scene={lyric.language === 'ja' ? 'ja' : 'ko'} />
                    <div className={al.heroInner}>
                        <nav className={al.crumbs} aria-label="Breadcrumb">
                            <Link href="/lyrics">Song lyrics</Link> <span aria-hidden="true">›</span> <span>{lyric.title}</span>
                        </nav>
                        <h1 className={`${al.heroTitle} ${al.heroTitleSm}`}>{lyric.title}</h1>
                        <p className={al.heroSub}>
                            {lyric.artist ? <><b>{lyric.artist}</b> · </> : null}{langName} lyrics with English translation
                        </p>
                        <ul className={al.heroFacts}>
                            {lyric.genre && <li>{lyric.genre}</li>}
                            {lyric.anime && <li>{lyric.anime}</li>}
                            {lyric.viewCount ? <li>{Number(lyric.viewCount).toLocaleString('en-US')} views</li> : null}
                        </ul>
                    </div>
                </header>

                <div className={`${al.phraseBody} ${styles.songBody}`}>
                    <div className={al.phraseMain}>
                        {sheet}

                        <div className={styles.inlineExtras}>
                            {videoId && <VideoFacade id={videoId} title={lyric.title} source="lyrics_inline" />}
                            <LyricTryCard lang={lyric.language} source="lyrics_mid" id="lyrics-try-mid" />
                        </div>

                        {quiz}
                        {about}
                        {studyNotes}
                        {moreSongs}

                        <div className={styles.shareRow}>
                            <p className={styles.shareLabel}>Share this song</p>
                            {shareButtons}
                        </div>

                        <LyricComments lyricId={lyricId} />
                    </div>

                    <aside className={al.phraseRail}>
                        <div className={al.railSticky}>
                            {videoId && <VideoFacade id={videoId} title={lyric.title} source="lyrics_rail" />}
                            <LyricTryCard lang={lyric.language} source="lyrics_rail" id="lyrics-try-rail" />
                        </div>
                    </aside>
                </div>

                {panel}
                {publicExtras}
                <Footer />
            </Shell>
        );
    }

    // Signed-in readers: the app shell with song details, then the lyrics.
    return (
        <Shell>
            <div className={styles.lyricsContainer}>
                <div className={styles.lyricsHeader}>
                    <div className={styles.backButton}>
                        <Link href="/lyrics">
                            <MaterialSymbolsArrowBackRounded />
                            {t('lyrics.detail.back')}
                        </Link>
                        <Link href="/lyrics/favorites">
                            {t('lyrics.detail.backToFavorites', 'Back to Favorites')}
                        </Link>
                    </div>

                    <h1>{lyric.title}</h1>
                    {lyric.artist && <h2>{t('lyrics.detail.by')}: {lyric.artist}</h2>}
                    <div className={styles.lyricTags}>
                        <div className={styles.lyricTag}>
                            {t('lyrics.detail.tags.language')}: {supportedLanguages[lyric.language].toUpperCase()}
                        </div>
                        <div className={styles.lyricTag}>
                            {t('lyrics.detail.tags.genre')}: {lyric.genre.toUpperCase()}
                        </div>
                        {lyric.anime && (
                            <div className={`${styles.lyricTag} ${styles.anime}`}>
                                {t('lyrics.detail.tags.anime')}: {lyric.anime}
                            </div>
                        )}
                        {lyric.viewCount && (
                            <div className={`${styles.lyricTag} ${styles.viewCount}`}>
                                <BasilEyeSolid />
                                {lyric.viewCount}
                            </div>
                        )}
                        <div className={`${styles.lyricTag} ${styles.commentCount}`}>
                            <MaterialSymbolsChatBubbleOutline />
                            {lyric.commentCount || 0}
                        </div>
                        <button
                            className={`${styles.favoriteButton} ${isFavorited ? styles.favorited : ''}`}
                            onClick={handleFavoriteToggle}
                            disabled={favoritesLoading}
                            title={isFavorited ? t('lyrics.detail.removeFavorite', 'Remove from favorites') : t('lyrics.detail.addFavorite', 'Add to favorites')}
                        >
                            {isFavorited ? <MaterialSymbolsFavorite /> : <MaterialSymbolsFavoriteOutline />}
                            {favoritesLoading ? '...' : (isFavorited ? t('lyrics.detail.favorited', 'Favorited') : t('lyrics.detail.favorite', 'Favorite'))}
                        </button>
                    </div>

                    {videoId && (
                        <div className={styles.youtubeContainer}>
                            <VideoFacade id={videoId} title={lyric.title} source="lyrics_app" />
                        </div>
                    )}

                    {shareButtons}
                </div>

                {sheet}
                {panel}
                {quiz}
                {about}
                {studyNotes}
                {moreSongs}

                <LyricComments lyricId={lyricId} />
            </div>
        </Shell>
    );
};

export default LyricPageClient;
