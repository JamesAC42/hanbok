import Link from 'next/link';
import PopularSayings from '@/components/phrases/PopularSayings';
import PopularSongs from '@/components/lyrics/PopularSongs';
import PopularWords from '@/components/phrases/PopularWords';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import Example from '@/components/learn/Example';
import Mascot from '@/components/Mascot';
import TryCard from '@/components/phrases/TryCard';
import SayIt from '@/components/phrases/SayIt';
import DeckCard from '@/components/phrases/DeckCard';
import WorkbookCard from '@/components/workbook/WorkbookCard';
import RememberPhrase from '@/components/phrases/RememberPhrase';
import { phrasePresets, richest, shortest, whyFor, deckWords } from '@/components/phrases/presets';
import PasteBox from '@/components/adlanding/PasteBox';
import StickyTry from '@/components/adlanding/StickyTry';
import SaveWord from '@/components/adlanding/SaveWord';
import HeroArtPreload from '@/components/adlanding/HeroArtPreload';
import { AfterBreakdown, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { ProofReviews } from '@/components/adlanding/ProofReviews';
import { sayings, getSaying, sayingHref, CATEGORIES } from '@/content/how-to-say';
import { phraseHref } from '@/content/phrases';
import { getJaSaying, jaSayingHref } from '@/content/japanese-how-to-say';
import { getZhSaying, zhSayingHref } from '@/content/chinese-how-to-say';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import WordCardFigure from '@/components/phrases/WordCardFigure';
import styles from '@/styles/pages/learn.module.scss';
import al from '@/styles/pages/adlanding.module.scss';

export const dynamicParams = false;

export function generateStaticParams() {
    return sayings.map(({ slug }) => ({ slug }));
}

const REGISTER = {
    casual: 'Casual',
    polite: 'Polite',
    formal: 'Formal',
    any: 'Any',
};
// The pill under the answer, as on phrase pages.
const REGISTER_PILL = {
    casual: 'Casual: friends, family and anyone you speak casually with',
    polite: 'Polite: safe with most people',
    formal: 'Formal: strangers, work, customers',
    any: 'Fine in most situations',
};
// The answer's register: from the matching row of the ways table (잘 자요 matches 잘 자).
const answerRegister = (s) => {
    const ko = s.answer.ko.replace(/[?!.]+$/, '');
    const way = s.ways.find((w) => w.ko === ko) || s.ways.find((w) => ko.startsWith(w.ko) || w.ko.startsWith(ko));
    if (!way) return 'any';
    if (way.ko !== ko && ko.endsWith('요')) return 'polite';
    return way.register;
};

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const s = getSaying(slug);
    if (!s) return {};
    const english = s.english.charAt(0).toUpperCase() + s.english.slice(1);
    // Hand-written seo.title / seo.description (top pages by Search Console impressions) win over the template.
    const title = s.seo?.title || `How to Say "${english}" in Korean (${s.answer.ko})`;
    const description = s.seo?.description || `"${s.english}" in Korean is ${s.answer.ko} (${s.answer.roman}). Casual, polite and formal ways to say it, when to use each, and example sentences you can tap to break down.`;
    const url = sayingHref(s);
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export default async function SayingPage({ params }) {
    const { slug } = await params;
    const s = getSaying(slug);
    if (!s) notFound();
    const url = `${SITE_URL}${sayingHref(s)}`;
    const category = CATEGORIES.find((c) => c.key === s.category);
    const related = (s.related || []).map(getSaying).filter(Boolean);
    const phraseLinks = s.ways.filter((w) => w.phrase);
    const japanese = getJaSaying(s.slug);
    const chinese = getZhSaying(s.slug);
    const { ko } = s.answer;
    const register = answerRegister(s);

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: `How to say "${s.english}" in Korean`,
            url,
            inLanguage: 'en',
            primaryImageOfPage: { '@type': 'ImageObject', url: `${url}/opengraph-image`, width: 1200, height: 630 },
        },
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'How to say it in Korean', item: `${SITE_URL}/how-to-say` },
                { '@type': 'ListItem', position: 2, name: `How to say "${s.english}" in Korean`, item: url },
            ],
        },
        s.faq?.length && {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: s.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
    ].filter(Boolean);

    const presets = phrasePresets(s.examples);
    const start = presets.length ? richest(presets) : 0;
    const why = whyFor(ko, register);
    const deck = deckWords(
        { w: ko, en: s.answer.en },
        [],
        related.map((r) => ({ w: r.answer.ko, en: r.answer.en })),
    );
    const deckCard = (spot) => deck.length > 2 && <DeckCard word={ko} words={deck} source="how_to_say" spot={spot} />;
    const tryOwn = (id) => (
        <div className={al.railCard}>
            <h2 className={al.railTitle}>Saw <span lang="ko">{ko}</span> somewhere?</h2>
            <p className={al.railText}>Paste the whole line from the show, song or chat. Hanbok explains every word and the grammar in it.</p>
            <PasteBox lang="ko" source="how_to_say_rail" id={id} placeholder="Paste a Korean line" />
            <p className={al.railFine}>Free, no sign-up for your first breakdowns.</p>
        </div>
    );

    return (
        <LearnShell bleed>
            <JsonLd data={structuredData} />
            <div className={al.page}>
                <section className={`${al.phraseHero} ${al.sceneKo}`}>
                    <HeroArtPreload scene="ko" />
                    <RememberPhrase ko={ko} en={s.answer.en} lang="ko" />
                    <div className={al.phraseHeroInner}>
                        <div className={al.phraseAnswer}>
                            <nav className={al.crumbs} aria-label="Breadcrumb">
                                <Link href="/how-to-say">How to say it in Korean</Link> <span aria-hidden="true">›</span>{' '}
                                {category && <><Link href={`/how-to-say#${category.key}`}>{category.title}</Link> <span aria-hidden="true">›</span> </>}
                                <span>{s.english}</span>
                            </nav>
                            <h1 className={al.phraseQ}>How to say &ldquo;{s.english}&rdquo; in Korean</h1>
                            <p className={al.phraseWord}><b lang="ko">{ko}</b><span>{s.answer.roman}</span></p>
                            <p className={al.phraseMeaning}>{s.answer.en}</p>
                            <div className={al.phraseMeta}>
                                <SayIt text={ko} sentence={shortest(presets)} source="how_to_say" />
                                <SaveWord ko={ko} en={s.answer.en} />
                                <span className={al.register}>{REGISTER_PILL[register] || REGISTER_PILL.any}</span>
                            </div>
                        </div>
                        {presets.length > 0 && (
                            <div className={al.phraseCard}>
                                <Mascot pose="teach" size={86} label="" className={al.heroMascot} />
                                <p className={al.phraseCardLabel}>See it in a real sentence</p>
                                <TryCard word={ko} register={register} why={why} presets={presets} start={start} source="how_to_say_top" />
                            </div>
                        )}
                    </div>
                </section>

                <div className={al.phraseBody}>
                    <div className={al.phraseMain}>
                        <div className={al.answer}><p>{s.intro}</p></div>
                        {/* Starts after the Dec 24 phrase-page test read. */}
                        <WorkbookCard page="how_to_say" slug={s.slug} slim from="2026-12-24T19:00:00Z" />
                        <WordCardFigure src={`${sayingHref(s)}/opengraph-image`} alt={`"${s.english}" in Korean is ${s.answer.ko} (${s.answer.roman})`} />

                        <section className={al.phraseSection}>
                            <h2 className={al.phraseH2} id="ways">Ways to say it</h2>
                            <div className={styles.tableWrap}>
                                <table className={styles.table}>
                                    <thead><tr><th>Korean</th><th>Level</th><th>When to use it</th></tr></thead>
                                    <tbody>
                                        {s.ways.map((w) => (
                                            <tr key={w.ko}>
                                                <td>
                                                    <span lang="ko">{w.ko}</span>
                                                    <br /><small>{w.roman}</small>
                                                </td>
                                                <td>{REGISTER[w.register] || w.register}</td>
                                                <td>{w.note}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        <section className={al.phraseSection}>
                            <h2 className={al.phraseH2} id="examples">Examples</h2>
                            <p className={al.phraseDek}>Tap a word to see what it means. Break down a line to get the grammar too.</p>
                            {s.examples.map((ex) => (
                                <div key={ex.en} className={al.phraseExample}>
                                    {ex.context && <p className={al.phraseContext}>{ex.context}</p>}
                                    <Example words={ex.words} translation={ex.en} source="how_to_say_example" cta="Break this down" />
                                </div>
                            ))}
                        </section>

                        <div className={al.railInline}>{deckCard('inline')}</div>

                        <div className={al.railInline}>{tryOwn('how-to-say-try-mid')}</div>

                        <WorkbookCard page="how_to_say" slug={s.slug} />

                        <section className={al.phraseSection}>
                            <h2 className={al.phraseH2} id="tips">Tips</h2>
                            <ol className={al.usage}>
                                {s.tips.map((para) => <li key={para}>{para}</li>)}
                            </ol>
                            {phraseLinks.length > 0 && (
                                <p className={al.phraseDek}>
                                    More on {phraseLinks.map((w, i) => (
                                        <span key={w.ko}>
                                            {i > 0 && (i === phraseLinks.length - 1 ? ' and ' : ', ')}
                                            <Link href={phraseHref(w.phrase)} lang="ko">{w.phrase.ko}</Link>
                                        </span>
                                    ))}{' '}in our Korean phrase guides.
                                </p>
                            )}
                            {japanese && (
                                <p className={al.phraseDek}>
                                    Learning Japanese too? Here is <Link href={jaSayingHref(japanese)}>how to say &ldquo;{japanese.english}&rdquo; in Japanese</Link>.
                                </p>
                            )}
                            {chinese && (
                                <p className={al.phraseDek}>
                                    Learning Chinese too? Here is <Link href={zhSayingHref(chinese)}>how to say &ldquo;{chinese.english}&rdquo; in Chinese</Link>.
                                </p>
                            )}
                        </section>

                        {s.faq?.length > 0 && <Faq items={s.faq} title="Questions learners ask" inColumn />}

                        {related.length > 0 && (
                            <section className={al.phraseSection}>
                                <h2 className={al.phraseH2}>Say more in Korean</h2>
                                <ul className={al.related}>
                                    {related.map((r) => (
                                        <li key={r.slug}>
                                            <Link href={sayingHref(r)}>
                                                <b lang="ko">{r.answer.ko}</b>
                                                <small>{r.answer.roman}</small>
                                                <span>{r.english}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </div>

                    <aside className={al.phraseRail}>
                        <div className={al.railSticky}>
                            {tryOwn('how-to-say-try-rail')}
                            {deckCard('rail')}
                        </div>
                    </aside>
                </div>

                <AfterBreakdown word={ko} wordEn={s.answer.en} sentence={presets[start]?.sentence || ko} />

                <Suspense fallback={null}>
                    <ProofReviews />
                </Suspense>

                <PopularWords />
                <PopularSayings exclude={s.slug} />
                <PopularSongs lang="ko" />

                <FinalCta source="how_to_say" title={`Want to say more than ${ko}?`}>
                    <p className={al.finalSub}>Paste any Korean line you saw. Hanbok explains every word in it.</p>
                    <PasteBox lang="ko" source="how_to_say" id="how-to-say-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
            <StickyTry source="how_to_say" paste="ko" title={`See ${ko} in your own line`} />
        </LearnShell>
    );
}
