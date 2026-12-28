import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Example from '@/components/learn/Example';
import PhotoPick from '@/components/tools/PhotoPick';
import PasteBox from '@/components/adlanding/PasteBox';
import { Hero, Reviews, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import { getProof } from '@/lib/proof';
import styles from '@/styles/pages/adlanding.module.scss';
import { getSaleOffer } from '@/lib/saleOffer';

export const revalidate = 900;

const TITLE = 'Korean Photo Translator: Translate Korean from a Picture';
const DESCRIPTION = 'Upload a photo or screenshot with Korean in it. Hanbok reads the text, translates it, and explains every word and the grammar, with romanization and audio.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/korean-photo-translator' },
    openGraph: { url: '/korean-photo-translator', title: TITLE, description: DESCRIPTION, siteName: SITE_NAME },
    twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

// A sign you'd photograph in a subway station, broken down the way Hanbok does it.
const SIGN = [
    { parts: [{ t: '나가', g: 'go out', base: '나가다' }, { t: '는', g: 'that (describes the next word)', particle: true }] },
    { parts: [{ t: '곳', g: 'place' }] },
];

const STEPS = [
    ['Snap or upload', 'A photo of a sign or menu, or a screenshot of a drama, webtoon or chat.'],
    ['Hanbok reads it', 'It finds the Korean in the picture and turns it into text you can copy.'],
    ['See every word', 'Each word gets its meaning, dictionary form and romanization, plus the grammar and a translation.'],
];

const faq = [
    {
        q: 'How do I translate Korean from a picture?',
        a: 'Upload the photo or screenshot on this page, or take a photo with your phone. Hanbok reads the Korean in it, translates it, and breaks every sentence down word by word with grammar notes, romanization and audio.',
    },
    {
        q: 'Is the Korean photo translator free?',
        a: 'Photo breakdowns need a free account, which takes a few seconds to make. Your photo waits while you sign up and runs as soon as you are in. Typed sentences can be broken down without an account.',
    },
    {
        q: 'How is this different from Papago or Google Lens?',
        a: 'Papago and Google Lens are quick for getting the gist: they put a translation over the picture. Hanbok is for learning from it. It shows where each word starts and ends, what it means on its own, which grammar is in the sentence, and lets you save the words as flashcards.',
    },
    {
        q: 'Does it work with K-drama and webtoon screenshots?',
        a: 'Yes. Subtitles, webtoon speech bubbles, chat screenshots, signs and menus all work. Casual speech and slang are explained too.',
    },
    {
        q: 'What is Hanbok?',
        a: 'Hanbok (hanbokstudy.com) is a language learning site built around a sentence analyzer for Korean, Japanese and Chinese. You give it a sentence or a picture, and it breaks the Korean down word by word with grammar notes, a translation and audio. The words you look up turn into flashcards and short reviews.',
    },
];

export default async function KoreanPhotoTranslator() {
    const url = `${SITE_URL}/korean-photo-translator`;
    const [{ stats }, sale] = await Promise.all([getProof(revalidate), getSaleOffer(revalidate)]);

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'Hanbok Korean Photo Translator',
            url,
            description: DESCRIPTION,
            applicationCategory: 'EducationalApplication',
            operatingSystem: 'Web',
            inLanguage: 'en',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
        },
        {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
    ];

    return (
        <LearnShell bleed sale={sale}>
            <JsonLd data={structuredData} />
            <div className={styles.page}>
                <Hero
                    eyebrow="Korean photo translator"
                    title={<h1 className={styles.heroTitle}>Got Korean in a picture? <em>Snap it.</em></h1>}
                    sub="Signs, menus, K-drama screenshots, webtoons. Hanbok reads the Korean, translates it and explains every word."
                    scene="ko"
                    mascot="teach"
                >
                    <PhotoPick lang="ko" source="korean_photo" />
                </Hero>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="how">How it works</h2>
                    <ol className={styles.prose}>
                        {STEPS.map(([t, d]) => <li key={t}><b>{t}.</b> {d}</li>)}
                    </ol>
                </section>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="example">A subway sign, broken down</h2>
                    <div className={styles.narrow}>
                        <Example
                            words={SIGN}
                            translation="Way out (exit)"
                            note="Naganeun got: literally 'the place where you go out'."
                        />
                    </div>
                </section>

                <Reviews stats={stats} />

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="compare">Translate it, or learn it</h2>
                    <div className={styles.prose}>
                        <p>
                            Papago and Google Lens are great for the gist of a menu. If you want to read the next sign yourself,
                            you need to see how the Korean works: that is what Hanbok shows. See the full{' '}
                            <Link href="/vs/papago">Hanbok vs Papago</Link> comparison.
                        </p>
                        <p>
                            Prefer typing? The <Link href="/korean-sentence-analyzer">Korean sentence analyzer</Link> does the same for
                            text, and <Link href="/phrases">Korean words explained</Link> covers words like daebak, aigoo and oppa.
                        </p>
                    </div>
                </section>

                <Faq items={faq} title="Questions" />

                <FinalCta source="korean_photo" title="Got a line you can't read?">
                    <PasteBox lang="ko" source="korean_photo_bottom" id="photo-try-bottom" tone="dark" placeholder="Paste a Korean sentence" />
                </FinalCta>
            </div>
        </LearnShell>
    );
}
