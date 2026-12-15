import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import LyricPageClient from './LyricPageClient';
import StudyNotes from '@/components/lyrics/StudyNotes';
import SongQuiz from '@/components/lyrics/SongQuiz';
import AboutSong from '@/components/lyrics/AboutSong';
import MoreSongs from '@/components/lyrics/MoreSongs';
import PasteBox from '@/components/adlanding/PasteBox';
import { FinalCta } from '@/components/adlanding/LandingParts';
import { ProofReviews } from '@/components/adlanding/ProofReviews';
import al from '@/styles/pages/adlanding.module.scss';
import { classifyLyricPage } from '@/lib/lyricMetadata';
import { getPublicLyric, languageName, songLabel, JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import { buildVideoObject } from '@/lib/lyricVideo';
import { songFaqPage } from '@/lib/structuredData';
import { buildStudyNotes } from '@/lib/lyricStudy';
import { romanizeLyrics } from '@/lib/lyricRomanize';

// Share cards are the sibling opengraph-image and twitter-image modules.
// classifyLyricPage leaves those image fields unset, so Next keeps the files.
// No segment revalidate: without generateStaticParams this route is left out
// of the prerender manifest and Next serves it no-store either way.
export async function generateMetadata({ params }) {
    const { lyricId } = await params;
    // Empty metadata when the id is unknown. The page calls notFound() for the
    // HTTP 404. See classifyLyricPage for why this is not a noindex title.
    return classifyLyricPage(await getPublicLyric(lyricId)).metadata;
}

export default async function LyricPage({ params }) {
    const { lyricId } = await params;
    // The song itself is required for the H1. Review counts and the rest of
    // the catalog stream in after the hero, so neither blocks the first byte.
    const lyric = await getPublicLyric(lyricId);
    const classified = classifyLyricPage(lyric);
    if (classified.missing) notFound();

    // uploadDate is included only when the lyric document has a valid dateCreated.
    const videoObject = buildVideoObject({
        name: songLabel(lyric),
        description: classified.metadata.description,
        youtubeUrl: lyric.youtubeUrl,
        dateCreated: lyric.dateCreated,
    });
    const faqPage = songFaqPage(lyric);
    // The song's key words, most repeated first, for the quiz under the lyrics.
    const quizWords = buildStudyNotes(lyric).vocab;

    // Shown under the comments to signed-out visitors (most arrive from Google).
    const publicExtras = (
        <div className={al.page}>
            <Suspense fallback={null}>
                <ProofReviews />
            </Suspense>
            <FinalCta source="lyrics_page" title="Stuck on a line from another song?">
                <p className={al.finalSub}>Paste it here. Hanbok explains every word in it.</p>
                <PasteBox lang={lyric.language} source="lyrics_page" id="lyrics-try-bottom" tone="dark" placeholder="Paste the line here" />
            </FinalCta>
        </div>
    );

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'LearningResource',
            name: `Learn ${languageName(lyric.language)} with ${songLabel(lyric)}`,
            url: `${SITE_URL}/lyrics/${lyric.lyricId}`,
            inLanguage: lyric.language,
            learningResourceType: 'Song lyrics with translation and grammar breakdown',
            educationalLevel: 'Beginner to intermediate',
            isAccessibleForFree: true,
            about: {
                '@type': 'MusicRecording',
                name: lyric.title,
                ...(lyric.artist && { byArtist: { '@type': 'MusicGroup', name: lyric.artist } }),
            },
            provider: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
        },
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Lyrics', item: `${SITE_URL}/lyrics` },
                { '@type': 'ListItem', position: 2, name: songLabel(lyric), item: `${SITE_URL}/lyrics/${lyric.lyricId}` },
            ],
        },
        ...(videoObject ? [videoObject] : []),
        ...(faqPage ? [faqPage] : []),
    ];

    return (
        <>
            <JsonLd data={structuredData} />
            <LyricPageClient
                initialLyric={lyric}
                quiz={<SongQuiz words={quizWords} lang={lyric.language} lyricId={lyric.lyricId} title={lyric.title} />}
                about={<AboutSong lyric={lyric} />}
                studyNotes={<StudyNotes lyric={lyric} />}
                moreSongs={(
                    <Suspense fallback={null}>
                        <MoreSongs lyric={lyric} />
                    </Suspense>
                )}
                publicExtras={publicExtras}
                romanized={romanizeLyrics(lyric.lyricsText, lyric.language)}
            />
        </>
    );
}
