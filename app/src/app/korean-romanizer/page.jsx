import Link from 'next/link';
import { romanize } from 'es-hangul';
import LearnShell from '@/components/learn/LearnShell';
import Romanizer from '@/components/tools/Romanizer';
import PasteBox from '@/components/adlanding/PasteBox';
import { Hero, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import styles from '@/styles/pages/adlanding.module.scss';
import tool from '@/components/tools/Romanizer.module.scss';
import { getSaleOffer } from '@/lib/saleOffer';

const TITLE = 'Korean Romanizer: Hangul to English Letters, Free';
const DESCRIPTION = 'Type or paste Korean and see it in English letters, spelled the way it sounds (Revised Romanization). Free, instant, no sign-up. Plus the rules behind it.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/korean-romanizer' },
    openGraph: { url: '/korean-romanizer', title: TITLE, description: DESCRIPTION, siteName: SITE_NAME },
    twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

const CONSONANTS = [
    ['ㄱ', 'g / k'], ['ㄴ', 'n'], ['ㄷ', 'd / t'], ['ㄹ', 'r / l'], ['ㅁ', 'm'], ['ㅂ', 'b / p'], ['ㅅ', 's'],
    ['ㅇ', 'silent / ng'], ['ㅈ', 'j'], ['ㅊ', 'ch'], ['ㅋ', 'k'], ['ㅌ', 't'], ['ㅍ', 'p'], ['ㅎ', 'h'],
    ['ㄲ', 'kk'], ['ㄸ', 'tt'], ['ㅃ', 'pp'], ['ㅆ', 'ss'], ['ㅉ', 'jj'],
];
const VOWELS = [
    ['ㅏ', 'a'], ['ㅓ', 'eo'], ['ㅗ', 'o'], ['ㅜ', 'u'], ['ㅡ', 'eu'], ['ㅣ', 'i'], ['ㅐ', 'ae'], ['ㅔ', 'e'],
    ['ㅑ', 'ya'], ['ㅕ', 'yeo'], ['ㅛ', 'yo'], ['ㅠ', 'yu'], ['ㅒ', 'yae'], ['ㅖ', 'ye'],
    ['ㅘ', 'wa'], ['ㅝ', 'wo'], ['ㅙ', 'wae'], ['ㅞ', 'we'], ['ㅚ', 'oe'], ['ㅟ', 'wi'], ['ㅢ', 'ui'],
];

// Sound changes, romanized by the same library the tool uses.
const CHANGES = [
    ['한국어', 'Korean (language)', 'The ㄱ slides onto the next syllable.'],
    ['맛있어', "it's tasty", 'ㅅ moves over and keeps its s sound.'],
    ['같이', 'together', 'ㅌ before 이 turns into ch.'],
    ['국물', 'soup broth', 'ㄱ before ㅁ turns into ng.'],
    ['신라', 'Silla', 'ㄴ next to ㄹ turns into l.'],
    ['좋아', 'good', 'ㅎ goes silent between vowels.'],
].map(([ko, en, why]) => ({ ko, en, why, roman: romanize(ko) }));

const faq = [
    {
        q: 'Which romanization system does this use?',
        a: 'Revised Romanization of Korean, the official system in South Korea since 2000. It is what you see on road signs, maps and most textbooks. It spells words the way they sound, so it follows Korean sound changes: 같이 is gachi, not gati.',
    },
    {
        q: 'Why do some Korean names use different spellings?',
        a: 'Many names were romanized before 2000 or with the older McCune-Reischauer system, and people can choose how to spell their own name in English. So the same Korean syllable can appear as Lee, Yi or I, or as Park instead of Bak. The romanizer always gives the standard spelling.',
    },
    {
        q: 'Can I learn Korean with romanization only?',
        a: 'Romanization is a good bridge for the first days, but Hangul itself is quick to learn: most people can read it in a few hours. Learners who switch early pick up spelling and pronunciation much faster.',
    },
    {
        q: 'Does it tell me what the Korean means?',
        a: 'The romanizer only gives the sound. Press "What does it mean? Break it down" and Hanbok explains the sentence word by word, with grammar notes, a translation and audio.',
    },
    {
        q: 'What is Hanbok?',
        a: 'Hanbok (hanbokstudy.com) is a language learning site built around a sentence analyzer for Korean, Japanese and Chinese. You paste a sentence, such as a K-drama line, a song lyric or a message, and it breaks it down word by word with romanization, grammar notes, a translation and audio.',
    },
];

export default async function KoreanRomanizer() {
    const sale = await getSaleOffer();
    const url = `${SITE_URL}/korean-romanizer`;
    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'Hanbok Korean Romanizer',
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
                    eyebrow="Free Korean romanizer"
                    title={<h1 className={styles.heroTitle}>Turn Hangul into <em>English letters</em></h1>}
                    sub="Type or paste any Korean. You get it spelled the way it sounds, with the sound-change rules applied."
                    scene="ko"
                    mascot="teach"
                >
                    <Romanizer />
                </Hero>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="sound-changes">Why it isn&rsquo;t letter by letter</h2>
                    <div className={styles.prose}>
                        <p>
                            Korean letters change sound depending on their neighbors, and Revised Romanization spells the sound.
                            That is why the same letter can come out differently in two words.
                        </p>
                    </div>
                    <ul className={`${tool.changes} ${tool.wrap}`}>
                        {CHANGES.map((c) => (
                            <li key={c.ko}>
                                <b lang="ko">{c.ko} → {c.roman}</b>
                                <span>{c.en}</span>
                                <small>{c.why}</small>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="letters">Hangul letters in English</h2>
                    <div className={styles.prose}>
                        <p>
                            Consonants with two spellings take the first at the start of a syllable and the second at the end:
                            {' '}<span lang="ko">밥</span> is bap. <span lang="ko">ㅇ</span> is silent at the start of a syllable and ng at the end.
                        </p>
                    </div>
                    <h3 className={`${tool.sub} ${tool.wrap}`}>Consonants</h3>
                    <ul className={`${tool.letters} ${tool.wrap}`}>
                        {CONSONANTS.map(([k, r]) => <li key={k}><b lang="ko">{k}</b><span>{r}</span></li>)}
                    </ul>
                    <h3 className={`${tool.sub} ${tool.wrap}`}>Vowels</h3>
                    <ul className={`${tool.letters} ${tool.wrap}`}>
                        {VOWELS.map(([k, r]) => <li key={k}><b lang="ko">{k}</b><span>{r}</span></li>)}
                    </ul>
                </section>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="more">Read more Korean</h2>
                    <div className={styles.prose}>
                        <p>
                            Every <Link href="/phrases">Korean word page</Link> shows the romanization next to the Hangul, and so do the
                            {' '}<Link href="/how-to-say">how to say it in Korean</Link> pages and the <Link href="/korean-words">Korean word lists</Link>.
                            K-pop lyric pages show each line romanized under the Hangul.
                            New to Hangul? <Link href="/hangeul">Learn the Korean alphabet</Link> and you won&rsquo;t need romanization for long.
                        </p>
                    </div>
                </section>

                <Faq items={faq} title="Questions" />

                <FinalCta source="korean_romanizer" title="Want to know what it means too?">
                    <PasteBox lang="ko" source="korean_romanizer_bottom" id="romanizer-try-bottom" tone="dark" placeholder="Paste a Korean sentence" />
                </FinalCta>
            </div>
        </LearnShell>
    );
}
