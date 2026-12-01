import Link from 'next/link';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import Example from '@/components/learn/Example';
import LiveDemo from '@/components/adlanding/LiveDemo';
import PasteBox from '@/components/adlanding/PasteBox';
import SaveWord from '@/components/adlanding/SaveWord';
import StickyTry from '@/components/adlanding/StickyTry';
import { Hero, AfterBreakdown, Reviews, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { phrases, getPhrase, phraseHref, CATEGORIES } from '@/content/phrases';
import { apiGet, JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import { getProof } from '@/lib/proof';
import styles from '@/styles/pages/adlanding.module.scss';

export const dynamicParams = false;
// Song lines come from the API; refresh them daily as new songs are added.
export const revalidate = 86400;

export function generateStaticParams() {
    return phrases.map(({ slug }) => ({ slug }));
}

const titleFor = (p) => `${p.roman.charAt(0).toUpperCase()}${p.roman.slice(1)} (${p.ko}) Meaning in Korean`;
const REGISTER = {
    casual: 'Casual: friends and people younger than you',
    polite: 'Polite: safe with most people',
    formal: 'Formal: strangers, work, customers',
    any: 'Fine in most situations',
};

// The page's own example lines become the demo at the top.
const sentenceOf = (words) => words.map((w) => w.parts.map((part) => part.t).join('')).join(' ');
const demoPresets = (p) => p.examples.slice(0, 1).map((ex, i) => ({
    key: `ex${i + 1}`,
    label: `Example ${i + 1}`,
    sentence: sentenceOf(ex.words),
    en: ex.en,
    context: ex.context,
    words: ex.words,
}));

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const p = getPhrase(slug);
    if (!p) return {};
    // Hand-written seo.title / seo.description (top pages by Search Console impressions) win over the template.
    const title = p.seo?.title || `${titleFor(p)}: What It Means + Examples`;
    const description = p.seo?.description || `What does ${p.roman} (${p.ko}) mean? ${p.meaning}. When Koreans say it, who you can say it to, and example sentences you can tap to break down.`;
    const url = phraseHref(p);
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export default async function PhrasePage({ params }) {
    const { slug } = await params;
    const p = getPhrase(slug);
    if (!p) notFound();
    const url = `${SITE_URL}${phraseHref(p)}`;
    const category = CATEGORIES.find((c) => c.key === p.category);
    const related = (p.related || []).map(getPhrase).filter(Boolean);
    const [songs, { stats, stars }] = await Promise.all([
        apiGet(`/api/lyrics/lines?q=${encodeURIComponent(p.ko)}&limit=4`, { revalidate }),
        getProof(revalidate),
    ]);
    const lines = songs?.lines || [];
    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'DefinedTerm',
            name: p.ko,
            alternateName: [p.roman, ...(p.aka || [])],
            description: p.meaning,
            url,
            inLanguage: 'ko',
            inDefinedTermSet: { '@type': 'DefinedTermSet', name: 'Hanbok Korean phrases', url: `${SITE_URL}/phrases` },
        },
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Korean phrases', item: `${SITE_URL}/phrases` },
                { '@type': 'ListItem', position: 2, name: `${p.ko} (${p.roman})`, item: url },
            ],
        },
        p.faq?.length && {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: p.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
    ].filter(Boolean);

    const presets = demoPresets(p);

    return (
        <LearnShell bleed>
            <JsonLd data={structuredData} />
            <div className={styles.page}>
                <Hero
                    title={(
                        <>
                            <nav className={styles.crumbs} aria-label="Breadcrumb">
                                <Link href="/phrases">Korean phrases</Link> <span aria-hidden="true">›</span>{' '}
                                {category && <><Link href={`/phrases#${category.key}`}>{category.title}</Link> <span aria-hidden="true">›</span> </>}
                                <span lang="ko">{p.ko}</span>
                            </nav>
                            <h1 className={styles.phraseQ}>What does <span lang="ko">{p.ko}</span> ({p.roman}) mean?</h1>
                            <p className={styles.phraseWord}><b lang="ko">{p.ko}</b><span>{p.roman}</span></p>
                            <p className={styles.phraseMeaning}>{p.meaning}</p>
                            <div className={styles.phraseMeta}>
                                <span className={styles.register}>{REGISTER[p.register]}</span>
                                <SaveWord ko={p.ko} en={p.meaning} />
                            </div>
                        </>
                    )}
                >
                    {presets.length > 0 && <LiveDemo presets={presets} lang="ko" source="phrase_page_top" />}
                </Hero>

                <div className={styles.answer}><p>{p.intro}</p></div>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="how-to-use">How to use <span lang="ko">{p.ko}</span></h2>
                    <ol className={styles.usage}>
                        {p.usage.map((para) => <li key={para}>{para}</li>)}
                    </ol>
                    {p.literal && (
                        <p className={styles.origin} id="origin"><b>Where it comes from</b>{p.literal}</p>
                    )}
                </section>

                <section className={styles.section}>
                    <h2 className={styles.sectionTitle} id="examples">Examples</h2>
                    <p className={styles.sectionDek}>Tap a word to see what it means and save it.</p>
                    <div className={styles.narrow}>
                        {p.examples.map((ex) => (
                            <div key={ex.en} className={styles.phraseExample}>
                                {ex.context && <p className={styles.phraseContext}>{ex.context}</p>}
                                <Example words={ex.words} translation={ex.en} />
                            </div>
                        ))}
                    </div>
                </section>

                {p.forms?.length > 0 && (
                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle} id="forms">Other ways to say it</h2>
                        <ul className={styles.forms}>
                            {p.forms.map((f) => (
                                <li key={f.ko}>
                                    <b lang="ko">{f.ko}</b>
                                    <span>{f.en}</span>
                                    {f.note && <small>{f.note}</small>}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                {lines.length > 0 && (
                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle} id="songs">Hear it in songs</h2>
                        <p className={styles.sectionDek}>Real lines from songs broken down on Hanbok.</p>
                        <ul className={styles.lines}>
                            {lines.map((line) => (
                                <li key={`${line.lyricId}-${line.text}`}>
                                    <Link href={`/lyrics/${line.lyricId}`} className={styles.line}>
                                        <span className={styles.lineKo} lang="ko">{line.text}</span>
                                        <span className={styles.lineEn}>{line.translation}</span>
                                        <span className={styles.lineSong}>{line.title}{line.artist ? ` · ${line.artist}` : ''}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <AfterBreakdown
                    word={p.ko}
                    wordEn={p.meaning}
                    sentence={presets[0]?.sentence || p.ko}
                />

                {p.faq?.length > 0 && <Faq items={p.faq} title="Questions learners ask" />}

                {related.length > 0 && (
                    <section className={styles.section}>
                        <h2 className={styles.sectionTitle}>Related words</h2>
                        <ul className={styles.related}>
                            {related.map((r) => (
                                <li key={r.slug}>
                                    <Link href={phraseHref(r)}>
                                        <b lang="ko">{r.ko}</b>
                                        <small>{r.roman}</small>
                                        <span>{r.meaning}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <Reviews stats={stats} stars={stars} />

                <FinalCta source="phrase_page" title={`Heard ${p.ko} in a drama or a song?`}>
                    <p className={styles.finalSub}>Paste the whole line. Hanbok explains every word in it.</p>
                    <PasteBox lang="ko" source="phrase_page" id="phrase-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
            <StickyTry source="phrase_page" title={`See ${p.ko} in your own line`} />
        </LearnShell>
    );
}
