import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Example from '@/components/learn/Example';
import PhotoPick from '@/components/tools/PhotoPick';
import PasteBox from '@/components/adlanding/PasteBox';
import { Hero, Reviews, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import { getProof } from '@/lib/proof';
import styles from '@/styles/pages/adlanding.module.scss';

export const revalidate = 900;

const TITLE = 'Japanese Manga Translator: Translate a Manga Page or Screenshot';
const DESCRIPTION = 'Upload a manga page, anime screenshot or game panel. Hanbok reads the Japanese, translates it, and explains every word with furigana and grammar notes.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/japanese-manga-translator' },
    openGraph: { url: '/japanese-manga-translator', title: TITLE, description: DESCRIPTION, siteName: SITE_NAME },
    twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

// A classic shounen panel line, broken down the way Hanbok does it.
const SIGN = [
    { parts: [{ t: 'もう', g: 'anymore' }] },
    { parts: [{ t: '逃げ', g: 'run away', r: 'にげ', base: '逃げる' }, { t: 'ない', g: 'not', particle: true }] },
    { parts: [{ t: 'って', g: 'casual quote: "that..."', particle: true }] },
    { parts: [{ t: '決め', g: 'decide', r: 'きめ', base: '決める' }, { t: 'た', g: 'past tense', particle: true }, { t: 'んだ', g: 'stresses it', particle: true }] },
];

const STEPS = [
    ['Snap or upload', 'A manga page or panel, an anime screenshot, a game text box or a sign.'],
    ['Hanbok reads it', 'It finds the Japanese in the picture and turns it into text you can copy.'],
    ['See every word', 'Each word gets its reading (furigana), meaning and dictionary form, plus the grammar and a translation.'],
];

const faq = [
    {
        q: 'How do I translate a manga page?',
        a: 'Upload the page or a screenshot of the panel on this page, or take a photo of a printed volume. Hanbok reads the Japanese in it, translates it, and breaks each line down word by word with furigana, grammar notes and audio.',
    },
    {
        q: 'Is the manga translator free?',
        a: 'Photo breakdowns need a free account, which takes a few seconds to make. Your page waits while you sign up and runs as soon as you are in. Typed sentences can be broken down without an account.',
    },
    {
        q: 'Do I need furigana on the page?',
        a: 'No. Hanbok gives every word with kanji its reading, so pages without furigana work too.',
    },
    {
        q: 'Is this a scanlation tool?',
        a: 'No. It does not redraw the page in English. It is for learning: it shows how each line works so you can read the next one yourself.',
    },
    {
        q: 'What is Hanbok?',
        a: 'Hanbok (hanbokstudy.com) is a language learning site built around a sentence analyzer for Japanese, Korean and Chinese. You give it a sentence or a picture, and it breaks it down word by word with readings, grammar notes, a translation and audio. The words you look up turn into flashcards and short reviews.',
    },
];

export default async function JapaneseMangaTranslator() {
    const url = `${SITE_URL}/japanese-manga-translator`;
    const { stats } = await getProof(revalidate);

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'Hanbok Japanese Manga Translator',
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
        <LearnShell bleed>
            <JsonLd data={structuredData} />
            <div className={styles.page}>
                <Hero
                    eyebrow="Japanese manga translator"
                    title={<h1 className={styles.heroTitle}>Stuck on a manga page? <em>Snap it.</em></h1>}
                    sub="Manga panels, anime screenshots, game text. Hanbok reads the Japanese, adds furigana and explains every word."
                    scene="ja"
                    mascot="wave"
                >
                    <PhotoPick lang="ja" source="manga_photo" placeholder="Or paste Japanese text" hint="Manga pages, anime and game screenshots, signs." />
                </Hero>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="how">How it works</h2>
                    <ol className={styles.prose}>
                        {STEPS.map(([t, d]) => <li key={t}><b>{t}.</b> {d}</li>)}
                    </ol>
                </section>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="example">A manga line, broken down</h2>
                    <div className={styles.narrow}>
                        <Example
                            lang="ja"
                            words={SIGN}
                            translation="I decided I won't run away anymore."
                            note="Mou nigenai tte kimetanda."
                        />
                    </div>
                </section>

                <Reviews stats={stats} />

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="compare">Read it, don&rsquo;t just translate it</h2>
                    <div className={styles.prose}>
                        <p>
                            A translation overlay tells you what a bubble says once. Hanbok shows how the Japanese works, so the same
                            words and endings make sense on the next page. If you use ichi.moe for text, see{' '}
                            <Link href="/vs/ichi-moe">Hanbok vs ichi.moe</Link>.
                        </p>
                        <p>
                            Prefer typing? The <Link href="/japanese-sentence-analyzer">Japanese sentence analyzer</Link> does the same for
                            text, and the <Link href="/japanese/grammar">Japanese grammar list</Link> explains the endings you see in manga.
                        </p>
                    </div>
                </section>

                <Faq items={faq} title="Questions" />

                <FinalCta source="manga_photo" title="Got a line you can't read?">
                    <PasteBox lang="ja" source="manga_photo_bottom" id="manga-try-bottom" tone="dark" placeholder="Paste a Japanese sentence" />
                </FinalCta>
            </div>
        </LearnShell>
    );
}
