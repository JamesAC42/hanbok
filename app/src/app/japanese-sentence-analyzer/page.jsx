import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Example from '@/components/learn/Example';
import LiveDemo from '@/components/adlanding/LiveDemo';
import PasteBox from '@/components/adlanding/PasteBox';
import StickyTry from '@/components/adlanding/StickyTry';
import { Hero, Proof, AfterBreakdown, Reviews, Plans, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { JA_PRESETS } from '@/content/adlanding/presets';
import { apiGet, JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import styles from '@/styles/pages/adlanding.module.scss';

export const revalidate = 900;

const TITLE = 'Free Japanese Sentence Analyzer: Word-by-Word Breakdown with Furigana';
const DESCRIPTION = 'Paste any Japanese sentence and see how it is built: every word with its reading and dictionary form, particles and verb endings explained, grammar points named, plus a translation and audio. Free to try, no account needed.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/japanese-sentence-analyzer' },
    openGraph: { url: '/japanese-sentence-analyzer', title: TITLE, description: DESCRIPTION, siteName: SITE_NAME },
    twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

// One chip part: text, gloss, and optional reading (furigana) and dictionary form.
const w = (t, g, r, base) => ({ t, g, ...(r && { r }), ...(base && { base }) });
const p = (t, g, base) => ({ t, g, particle: true, ...(base && { base }) });

const EXAMPLE = [
    { parts: [w('私', 'I', 'わたし'), p('は', 'topic marker: "as for me"')] },
    { parts: [w('毎日', 'every day', 'まいにち')] },
    { parts: [w('アニメ', 'anime'), p('を', 'object marker')] },
    { parts: [w('見', 'watch', 'み', '見る'), p('ながら', 'while doing')] },
    { parts: [w('日本語', 'Japanese (language)', 'にほんご'), p('を', 'object marker')] },
    { parts: [w('勉強', 'study', 'べんきょう'), p('して', 'do (te-form)', 'する'), p('います', 'be doing (polite)', 'いる'), p('。', '')] },
];

const faq = [
    {
        q: 'What is Hanbok?',
        a: 'Hanbok (hanbokstudy.com) is a language learning site built around a sentence analyzer for Japanese, Korean and Chinese. You paste a sentence, such as an anime line, a song lyric or a message, and it breaks the sentence down word by word with readings, grammar notes, a translation and audio. The words and grammar you look up turn into flashcards and short reviews.',
    },
    {
        q: 'How do I break down a Japanese sentence word by word?',
        a: 'Paste the sentence into the Hanbok Japanese sentence analyzer on this page. Japanese is written without spaces, so it first splits the sentence into words. Then it gives each word its reading in hiragana, its dictionary form and its meaning, marks every particle and verb ending, and explains the grammar points it finds.',
    },
    {
        q: 'Is the Japanese sentence analyzer free?',
        a: 'Yes. You can try a few breakdowns without an account, and a free account gives you 5 a week. Basic and Plus plans give you unlimited breakdowns.',
    },
    {
        q: 'Does it show furigana and romaji?',
        a: 'Yes. Every word with kanji gets its reading, and you can listen to the whole sentence read aloud.',
    },
    {
        q: 'How is this different from Google Translate or DeepL?',
        a: 'A translator gives you a sentence back in English. Hanbok shows you how the Japanese sentence works: where each word starts and ends, how each kanji is read, what every particle and verb ending does, and which grammar points are in it. You learn the sentence instead of just reading a translation.',
    },
    {
        q: 'Can I use it for anime, manga and song lyrics?',
        a: 'Yes. Paste any line from an anime, a manga, a song, a game or a text message. Casual speech is fine. You can also paste a screenshot and Hanbok reads the Japanese in it.',
    },
    {
        q: 'Does it help with JLPT grammar?',
        a: 'Yes. Grammar points in your sentence are named and explained, and the Hanbok Japanese grammar list covers over 100 points from JLPT N5 to N3, each with its own examples.',
    },
];

export default async function JapaneseSentenceAnalyzer() {
    const url = `${SITE_URL}/japanese-sentence-analyzer`;
    const [statsRes, lyricsRes] = await Promise.all([
        apiGet('/api/stats', { revalidate }),
        apiGet('/api/lyrics', { revalidate }),
    ]);
    const stats = statsRes?.success ? statsRes.stats : null;
    const songCount = lyricsRes?.lyrics?.length || null;

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'Hanbok Japanese Sentence Analyzer',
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
                    eyebrow="Free Japanese sentence analyzer"
                    title={<h1 className={styles.heroTitle}>Stuck on a line of Japanese? See what <em>every piece</em> does.</h1>}
                    sub="Anime, songs, manga, texts. Hanbok splits the sentence into words, adds readings for the kanji and explains each particle."
                    art={<span lang="ja">日本語</span>}
                    mascot="wave"
                >
                    <LiveDemo presets={JA_PRESETS} lang="ja" source="japanese_analyzer" />
                    <ul className={styles.heroFine}>
                        <li>3 free tries</li>
                        <li>No account</li>
                        <li>Furigana included</li>
                    </ul>
                </Hero>

                <Proof stats={stats} songCount={songCount} />

                <AfterBreakdown lang="ja" word="決める" wordEn="to decide" sentence="もう逃げないって決めたんだ" />

                <Reviews />

                <Plans />

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="example">With furigana</h2>
                    <div className={styles.narrow}>
                        <Example
                            lang="ja"
                            words={EXAMPLE}
                            translation="I study Japanese every day while watching anime."
                            note="Watashi wa mainichi anime o minagara nihongo o benkyou shite imasu."
                        />
                    </div>
                </section>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="how-to-read">How to read a Japanese sentence</h2>
                    <div className={styles.prose}>
                        <p>
                            The verb comes last, and a particle after each word says what job it does.
                            {' '}<span lang="ja">アニメを</span> is &ldquo;anime&rdquo; plus <span lang="ja">を</span>, the thing being watched.
                            The verb ending carries the tense and the politeness, like <span lang="ja">しています</span> (&ldquo;am doing&rdquo;, polite).
                        </p>
                        <p>
                            The particles people mix up most are <Link href="/japanese/grammar/wa-vs-ga" lang="ja">は and が</Link>, and
                            {' '}<Link href="/japanese/grammar/ni-vs-de" lang="ja">に and で</Link>. The{' '}
                            <Link href="/japanese/grammar">Japanese grammar list</Link> covers these and 100 more points from JLPT N5 to N3,
                            and <Link href="/japanese/phrases">Japanese words explained</Link> covers words like senpai and daijoubu.
                        </p>
                    </div>
                </section>

                <Faq items={faq} title="Questions" />

                <FinalCta source="japanese_analyzer" title="Got a line you can't read?">
                    <PasteBox lang="ja" source="japanese_analyzer_bottom" id="ja-analyzer-try-bottom" tone="dark" placeholder="Paste a Japanese sentence" />
                </FinalCta>
            </div>
            <StickyTry source="japanese_analyzer" />
        </LearnShell>
    );
}
