import { Suspense } from 'react';
import LyricPageClient from './LyricPageClient';
import StudyNotes from '@/components/lyrics/StudyNotes';
import AboutSong from '@/components/lyrics/AboutSong';
import MoreSongs from '@/components/lyrics/MoreSongs';
import PasteBox from '@/components/adlanding/PasteBox';
import { FinalCta } from '@/components/adlanding/LandingParts';
import { ProofReviews } from '@/components/adlanding/ProofReviews';
import al from '@/styles/pages/adlanding.module.scss';
import { getPublicLyric, languageName, songLabel, JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';

export async function generateMetadata({ params }) {
    const { lyricId } = await params;
    const lyric = await getPublicLyric(lyricId);
    if (!lyric) {
        return { title: 'Lyrics', robots: { index: false } };
    }

    const language = languageName(lyric.language);
    const title = `${lyric.title}${lyric.artist ? ` (${lyric.artist})` : ''} Lyrics: English Translation & Meaning`;
    const description = `${lyric.title}${lyric.artist ? ` by ${lyric.artist}` : ''}: full lyrics with a line-by-line English translation, plus study notes on the key ${language} words and grammar. Tap any line for a full breakdown.`;
    const url = `/lyrics/${lyric.lyricId}`;

    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export default async function LyricPage({ params }) {
    const { lyricId } = await params;
    // The song itself is required for the H1. Review counts and the rest of
    // the catalog stream in after the hero, so neither blocks the first byte.
    const lyric = await getPublicLyric(lyricId);

    // Shown under the comments to signed-out visitors (most arrive from Google).
    const publicExtras = lyric && (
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

    const structuredData = lyric && [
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
    ];

    return (
        <>
            {structuredData && <JsonLd data={structuredData} />}
            <LyricPageClient
                initialLyric={lyric}
                about={lyric && <AboutSong lyric={lyric} />}
                studyNotes={lyric && <StudyNotes lyric={lyric} />}
                moreSongs={lyric && (
                    <Suspense fallback={null}>
                        <MoreSongs lyric={lyric} />
                    </Suspense>
                )}
                publicExtras={publicExtras}
            />
        </>
    );
}
