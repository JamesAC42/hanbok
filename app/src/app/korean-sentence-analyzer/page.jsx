import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import LiveDemo from '@/components/adlanding/LiveDemo';
import PasteBox from '@/components/adlanding/PasteBox';
import StickyTry from '@/components/adlanding/StickyTry';
import { Hero, Proof, AfterBreakdown, Reviews, Plans, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { KO_PRESETS } from '@/content/adlanding/presets';
import { apiGet, JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import styles from '@/styles/pages/adlanding.module.scss';

// Numbers refresh every so often; the rest of the page is static.
export const revalidate = 900;

const TITLE = 'Free Korean Sentence Analyzer: Word-by-Word Breakdown';
const DESCRIPTION = 'Paste any Korean sentence and see how it is built: every word with its dictionary form, the particles and endings marked, grammar explained, plus a translation and audio. Free to try, no account needed.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/korean-sentence-analyzer' },
    openGraph: { url: '/korean-sentence-analyzer', title: TITLE, description: DESCRIPTION, siteName: SITE_NAME },
    twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

const faq = [
    {
        q: 'What is Hanbok?',
        a: 'Hanbok (hanbokstudy.com) is a Korean learning site built around a sentence analyzer. You paste a Korean sentence, such as a K-pop lyric, a drama line or a text message, and it breaks the sentence down word by word with grammar notes, a translation and audio. The words and grammar you look up turn into flashcards and short reviews.',
    },
    {
        q: 'How do I break down a Korean sentence word by word?',
        a: 'Paste the sentence into the Hanbok Korean sentence analyzer on this page. It splits the sentence into words, separates each word from its particles and endings, gives the dictionary form and romanization of every word, and explains the grammar patterns it finds. You can also tap any line on the Hanbok lyrics pages to see the same breakdown.',
    },
    {
        q: 'Is the Korean sentence analyzer free?',
        a: 'Yes. You can try 3 breakdowns a week without an account, and a free account gives you 5 a week. Basic and Plus plans give you unlimited breakdowns.',
    },
    {
        q: 'How is this different from Google Translate or Papago?',
        a: 'A translator gives you a sentence back in English. Hanbok shows you how the Korean sentence works: each word with its dictionary form, what every particle and ending does, and the grammar patterns in it. You learn the sentence instead of just reading a translation.',
    },
    {
        q: 'Can I use it for K-pop lyrics and K-drama lines?',
        a: 'Yes. Paste any line from a song, a drama, a webtoon or a text message. Casual speech and slang are fine. Many popular songs are also already broken down line by line on the Hanbok lyrics pages.',
    },
    {
        q: 'Does it show romanization and pronunciation?',
        a: 'Yes. Every word comes with romanization, and you can listen to the whole sentence read aloud.',
    },
    {
        q: 'Can I save the words I look up?',
        a: 'Yes. Save any word or the whole sentence with one tap. Saved words become flashcards, and saved grammar points become short reviews.',
    },
    {
        q: 'Does it work for Japanese and Chinese too?',
        a: 'Yes. The same analyzer breaks down Japanese and Chinese sentences, with readings like furigana and pinyin.',
    },
];

export default async function KoreanSentenceAnalyzer() {
    const url = `${SITE_URL}/korean-sentence-analyzer`;
    const [statsRes, lyricsRes] = await Promise.all([
        apiGet('/api/stats', { revalidate }),
        apiGet('/api/lyrics', { revalidate }),
    ]);
    const stats = statsRes?.success ? statsRes.stats : null;
    const songCount = lyricsRes?.lyrics?.filter((l) => l.language === 'ko' || !l.language).length || null;

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'Hanbok Korean Sentence Analyzer',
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
                    eyebrow="Free Korean sentence analyzer"
                    title={<h1 className={styles.heroTitle}>Paste any Korean sentence. See what <em>every piece</em> does.</h1>}
                    sub="Slang, drama lines, texts from friends. Hanbok explains every word, particle and ending."
                    art={<span lang="ko">문장</span>}
                >
                    <LiveDemo presets={KO_PRESETS} lang="ko" source="korean_analyzer" />
                    <ul className={styles.heroFine}>
                        <li>3 free tries</li>
                        <li>No account</li>
                        <li>Works on your phone</li>
                    </ul>
                </Hero>

                <Proof stats={stats} songCount={songCount} />

                <AfterBreakdown />

                <Reviews />

                <Plans />

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="how-to-read">How to read a Korean sentence</h2>
                    <div className={styles.prose}>
                        <p>
                            The verb comes last, and each word carries a particle that says what job it does.
                            In <span lang="ko">식당에 갔어</span>, <span lang="ko">에</span> marks the place you went.
                            Split those pieces off and most sentences stop looking like one long blur.
                            {' '}<Link href="/learn/korean-sentence-structure">Korean sentence structure</Link> walks through the order.
                        </p>
                        <p>
                            The particles people mix up most are <span lang="ko">은/는</span> and <span lang="ko">이/가</span>
                            {' '}(<Link href="/learn/korean-particles-eun-neun-vs-i-ga">here is the difference</Link>).
                            The verb ending tells you how polite the speaker is being, which{' '}
                            <Link href="/learn/korean-speech-levels">Korean speech levels</Link> covers. Learning from songs?{' '}
                            <Link href="/lyrics">Browse the song breakdowns</Link>.
                        </p>
                    </div>
                </section>

                <Faq items={faq} title="Questions" />

                <FinalCta source="korean_analyzer" title="Got a line you can't read?">
                    <PasteBox lang="ko" source="korean_analyzer_bottom" id="analyzer-try-bottom" tone="dark" />
                </FinalCta>
            </div>
            <StickyTry source="korean_analyzer" />
        </LearnShell>
    );
}
