import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Example from '@/components/learn/Example';
import LiveDemo from '@/components/adlanding/LiveDemo';
import PasteBox from '@/components/adlanding/PasteBox';
import StickyTry from '@/components/adlanding/StickyTry';
import { Hero, AfterBreakdown, Reviews, Plans, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import { getProof } from '@/lib/proof';
import styles from '@/styles/pages/adlanding.module.scss';
import { FREE_WEEKLY } from '@/lib/freePlan';

export const revalidate = 900;

const TITLE = 'Free Chinese Sentence Analyzer: Word-by-Word Breakdown with Pinyin';
const DESCRIPTION = 'Paste any Chinese sentence. See where each word starts and ends, its pinyin and meaning, the grammar, a translation, and audio. Free to try.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/chinese-sentence-analyzer' },
    openGraph: { url: '/chinese-sentence-analyzer', title: TITLE, description: DESCRIPTION, siteName: SITE_NAME },
    twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

// Demo sentences for the live card (same shape as JA_PRESETS; r = pinyin).
const ZH_PRESETS = [
    {
        key: 'drama',
        label: 'Drama',
        sentence: '你怎么还没睡？',
        en: 'Why are you still up?',
        words: [
            { r: 'nǐ', parts: [{ t: '你', g: 'you' }] },
            { r: 'zěnme', parts: [{ t: '怎么', g: 'how come' }] },
            { r: 'hái', parts: [{ t: '还', g: 'still' }] },
            { r: 'méi', parts: [{ t: '没', g: 'not (yet)', particle: true }] },
            { r: 'shuì', parts: [{ t: '睡', g: 'sleep' }, { t: '？', g: '' }] },
        ],
        note: { ko: '还没', text: 'means "still not." Add a verb and you get "still haven\'t...": 还没吃 is "still haven\'t eaten."' },
    },
    {
        key: 'song',
        label: 'Song',
        sentence: '我想你了',
        en: 'I miss you',
        words: [
            { r: 'wǒ', parts: [{ t: '我', g: 'I' }] },
            { r: 'xiǎng', parts: [{ t: '想', g: 'miss, think of' }] },
            { r: 'nǐ', parts: [{ t: '你', g: 'you' }] },
            { r: 'le', parts: [{ t: '了', g: 'marks a change: "now"', particle: true }] },
        ],
        note: { ko: '了', text: 'at the end says something has changed: "I\'ve started missing you."' },
    },
    {
        key: 'chat',
        label: 'Chat',
        sentence: '这个也太好吃了吧！',
        en: 'This is way too good!',
        words: [
            { r: 'zhège', parts: [{ t: '这个', g: 'this' }] },
            { r: 'yě', parts: [{ t: '也', g: 'really (stress)' }] },
            { r: 'tài', parts: [{ t: '太', g: 'too' }] },
            { r: 'hǎochī', parts: [{ t: '好吃', g: 'tasty' }] },
            { r: 'le ba', gloss: '(exclaims)', parts: [{ t: '了', g: 'closes 太...了', particle: true }, { t: '吧', g: 'softens it: "right?!"', particle: true }, { t: '！', g: '' }] },
        ],
        note: { ko: '也太…了吧', text: 'is how people gush online: "that is way too...!"' },
    },
];

const c = (t, g, r) => ({ parts: [{ t, g, ...(r && { r }) }] });

const EXAMPLE = [
    c('我', 'I', 'wǒ'),
    c('每天', 'every day', 'měitiān'),
    c('看', 'watch', 'kàn'),
    c('中文', 'Chinese', 'Zhōngwén'),
    c('电视剧', 'TV drama', 'diànshìjù'),
    c('学', 'learn', 'xué'),
    { parts: [{ t: '中文', g: 'Chinese', r: 'Zhōngwén' }, { t: '。', g: '' }] },
];

const faq = [
    {
        q: 'What is Hanbok?',
        a: 'Hanbok (hanbokstudy.com) is a language learning site built around a sentence analyzer for Chinese, Japanese and Korean. You paste a sentence, such as a drama line, a song lyric or a message, and it breaks the sentence down word by word with pinyin, grammar notes, a translation and audio. The words you look up turn into flashcards and short reviews.',
    },
    {
        q: 'How do I break down a Chinese sentence word by word?',
        a: 'Paste the sentence into the Hanbok Chinese sentence analyzer on this page. Chinese is written without spaces, so it first splits the characters into words. Then it gives each word its pinyin with tone marks and its meaning, marks particles like 了, 吗 and 吧, and explains the grammar in the sentence.',
    },
    {
        q: 'Is the Chinese sentence analyzer free?',
        a: `Yes. You can try a breakdown without an account, and a free account gives you ${FREE_WEEKLY} a week. Plus gives you unlimited breakdowns.`,
    },
    {
        q: 'Does it work with Traditional Chinese?',
        a: 'Yes. Hanbok supports both Simplified and Traditional Chinese.',
    },
    {
        q: 'How is this different from Google Translate or a pinyin converter?',
        a: 'A translator gives you the sentence back in English, and a pinyin converter only adds the sound. Hanbok shows how the sentence works: where each word starts and ends, what it means on its own, what particles like 了 and 吧 are doing, and which grammar patterns are in it.',
    },
    {
        q: 'Can I use it for C-dramas, songs and WeChat messages?',
        a: 'Yes. Paste any line from a drama, a song, a video comment or a chat. Slang and casual speech are fine. You can also paste a screenshot and Hanbok reads the Chinese in it.',
    },
];

export default async function ChineseSentenceAnalyzer() {
    const url = `${SITE_URL}/chinese-sentence-analyzer`;
    const { stats } = await getProof(revalidate);

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'Hanbok Chinese Sentence Analyzer',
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
                    eyebrow="Free Chinese sentence analyzer"
                    title={<h1 className={styles.heroTitle}>Can&rsquo;t read a line of Chinese? See what <em>every word</em> does.</h1>}
                    sub="Dramas, songs, comments, texts. Hanbok splits the characters into words, adds pinyin with tones and explains the grammar."
                    scene="zh"
                    mascot="wave"
                >
                    <LiveDemo presets={ZH_PRESETS} lang="zh" source="chinese_analyzer" />
                    <ul className={styles.heroFine}>
                        <li>Free to try</li>
                        <li>No account</li>
                        <li>Pinyin included</li>
                    </ul>
                </Hero>

                <Reviews stats={stats} />

                <AfterBreakdown lang="zh" word="想" wordEn="to miss, to want" sentence="我想你了" />

                <Plans />

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="example">With pinyin</h2>
                    <div className={styles.narrow}>
                        <Example
                            lang="zh"
                            words={EXAMPLE}
                            translation="I learn Chinese by watching Chinese dramas every day."
                            note="Wǒ měitiān kàn Zhōngwén diànshìjù xué Zhōngwén."
                        />
                    </div>
                </section>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="how-to-read">How to read a Chinese sentence</h2>
                    <div className={styles.prose}>
                        <p>
                            Chinese has no spaces, so the first job is finding the words: <span lang="zh">电视剧</span> is one word,
                            &ldquo;TV drama,&rdquo; not three. Verbs never change form. Time words like <span lang="zh">每天</span> (&ldquo;every
                            day&rdquo;) come early, and the order is usually who, when, does what.
                        </p>
                        <p>
                            Small particles carry a lot. <span lang="zh">了</span> marks a change or a finished action, <span lang="zh">吗</span> turns
                            a sentence into a yes-or-no question, and <span lang="zh">吧</span> softens it into a suggestion.
                            {' '}<Link href="/chinese/phrases">Chinese words explained</Link> covers slang like jiayou and 666,
                            and <Link href="/chinese/how-to-say">how to say it in Chinese</Link> covers hello, thank you, I love you and more.
                        </p>
                    </div>
                </section>

                <Faq items={faq} title="Questions" />

                <FinalCta source="chinese_analyzer" title="Got a line you can't read?">
                    <PasteBox lang="zh" source="chinese_analyzer_bottom" id="zh-analyzer-try-bottom" tone="dark" placeholder="Paste a Chinese sentence" />
                </FinalCta>
            </div>
            <StickyTry source="chinese_analyzer" />
        </LearnShell>
    );
}
