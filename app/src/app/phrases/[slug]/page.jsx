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
import { WORKBOOK_SLUGS } from '@/components/workbook/workbookWords';
import RememberPhrase from '@/components/phrases/RememberPhrase';
import { phrasePresets, richest, shortest, whyFor, deckWords } from '@/components/phrases/presets';
import PasteBox from '@/components/adlanding/PasteBox';
import SaveWord from '@/components/adlanding/SaveWord';
import StickyTry from '@/components/adlanding/StickyTry';
import HeroArtPreload from '@/components/adlanding/HeroArtPreload';
import { AfterBreakdown, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { phrases, getPhrase, phraseHref, CATEGORIES } from '@/content/phrases';
import { ProofReviews } from '@/components/adlanding/ProofReviews';
import { apiGet, JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import WordCardFigure from '@/components/phrases/WordCardFigure';
import styles from '@/styles/pages/adlanding.module.scss';

// Song lines that contain this word. Fetched below the hero so the phone
// image and the H1 are in the first HTML chunk.
async function PhraseSongLines({ word }) {
    const songs = await apiGet(`/api/lyrics/lines?q=${encodeURIComponent(word)}&limit=4`, { revalidate });
    const lines = songs?.lines || [];
    if (!lines.length) return null;
    return (
        <section className={styles.phraseSection}>
            <h2 className={styles.phraseH2} id="songs">Hear it in songs</h2>
            <p className={styles.phraseDek}>Real lines from songs broken down on Hanbok.</p>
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
    );
}

export const dynamicParams = false;
// Song lines come from the API; refresh them daily as new songs are added.
export const revalidate = 86400;

export function generateStaticParams() {
    return phrases.map(({ slug }) => ({ slug }));
}

const titleFor = (p) => `${p.roman.charAt(0).toUpperCase()}${p.roman.slice(1)} (${p.ko}) Meaning in Korean`;
const REGISTER = {
    casual: 'Casual: friends, family and anyone you speak casually with',
    polite: 'Polite: safe with most people',
    formal: 'Formal: strangers, work, customers',
    any: 'Fine in most situations',
};

// The spellings people search for (michoso, kamnida), said once in the text so
// a search for them finds the page. Romanized only, without the main one.
const alsoSpelled = (p) => [...new Set((p.aka || [])
    .filter((a) => /^[a-z][a-z' -]*$/i.test(a) && a.toLowerCase() !== p.roman.toLowerCase()))].slice(0, 8);

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const p = getPhrase(slug);
    if (!p) return {};
    // Hand-written seo.title / seo.description (top pages by Search Console impressions) win over the template.
    const title = p.seo?.title || titleFor(p);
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
            image: `${url}/opengraph-image`,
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

    const presets = phrasePresets(p.examples);
    const start = richest(presets);
    const why = whyFor(p.ko, p.register);
    const deck = deckWords(
        { w: p.ko, en: p.meaning },
        (p.forms || []).map((f) => ({ w: f.ko, en: f.en })),
        related.map((r) => ({ w: r.ko, en: r.meaning })),
    );
    const deckCard = (spot) => deck.length > 2 && <DeckCard word={p.ko} words={deck} spot={spot} />;
    const tryOwn = (id) => (
        <div className={styles.railCard}>
            <h2 className={styles.railTitle}>Heard <span lang="ko">{p.ko}</span> somewhere?</h2>
            <p className={styles.railText}>Paste the whole line from the show, song or chat. Hanbok explains every word and the grammar in it.</p>
            <PasteBox lang="ko" source="phrase_page_rail" id={id} placeholder="Paste a Korean line" />
            <p className={styles.railFine}>Free, no sign-up for your first breakdowns.</p>
        </div>
    );

    return (
        <LearnShell bleed>
            <JsonLd data={structuredData} />
            <div className={styles.page}>
                <section className={`${styles.phraseHero} ${styles.sceneKo}`}>
                    <HeroArtPreload scene="ko" />
                    <RememberPhrase ko={p.ko} en={p.meaning} lang="ko" />
                    <div className={styles.phraseHeroInner}>
                        <div className={styles.phraseAnswer}>
                            <nav className={styles.crumbs} aria-label="Breadcrumb">
                                <Link href="/phrases">Korean phrases</Link> <span aria-hidden="true">›</span>{' '}
                                {category && <><Link href={`/phrases#${category.key}`}>{category.title}</Link> <span aria-hidden="true">›</span> </>}
                                <span lang="ko">{p.ko}</span>
                            </nav>
                            <h1 className={styles.phraseQ}>What does <span lang="ko">{p.ko}</span> ({p.roman}) mean?</h1>
                            <p className={styles.phraseWord}><b lang="ko">{p.ko}</b><span>{p.roman}</span></p>
                            <p className={styles.phraseMeaning}>{p.meaning}</p>
                            <div className={styles.phraseMeta}>
                                <SayIt text={p.ko} sentence={shortest(presets)} test />
                                <SaveWord ko={p.ko} en={p.meaning} />
                                <span className={styles.register}>{REGISTER[p.register]}</span>
                            </div>
                        </div>
                        {presets.length > 0 && (
                            <div className={styles.phraseCard}>
                                <Mascot pose="teach" size={86} label="" className={styles.heroMascot} />
                                <p className={styles.phraseCardLabel}>See it in a real sentence</p>
                                <TryCard word={p.ko} register={p.register} why={why} presets={presets} start={start} />
                            </div>
                        )}
                    </div>
                </section>

                <div className={styles.phraseBody}>
                    <div className={styles.phraseMain}>
                        <div className={styles.answer}><p>{p.intro}</p></div>
                        {alsoSpelled(p).length > 0 && <p className={styles.alsoSpelled}>Also spelled {alsoSpelled(p).join(', ')}</p>}
                        <WorkbookCard page="phrase" slug={p.slug} slim word={WORKBOOK_SLUGS.has(p.slug) ? p.ko : undefined} />
                        <WordCardFigure src={`${phraseHref(p)}/opengraph-image`} alt={`${p.ko} (${p.roman}) means ${p.meaning.toLowerCase()} in Korean`} />

                        <section className={styles.phraseSection}>
                            <h2 className={styles.phraseH2} id="how-to-use">How to use <span lang="ko">{p.ko}</span></h2>
                            <ol className={styles.usage}>
                                {p.usage.map((para) => <li key={para}>{para}</li>)}
                            </ol>
                            {p.literal && (
                                <p className={styles.origin} id="origin"><b>Where it comes from</b>{p.literal}</p>
                            )}
                        </section>

                        <section className={styles.phraseSection}>
                            <h2 className={styles.phraseH2} id="examples">Examples</h2>
                            <p className={styles.phraseDek}>Tap a word to see what it means. Break down a line to get the grammar too.</p>
                            {p.examples.map((ex) => (
                                <div key={ex.en} className={styles.phraseExample}>
                                    {ex.context && <p className={styles.phraseContext}>{ex.context}</p>}
                                    <Example words={ex.words} translation={ex.en} source="phrase_page_example" cta="Break this down" />
                                </div>
                            ))}
                        </section>

                        <div className={styles.railInline}>{deckCard('inline')}</div>

                        <div className={styles.railInline}>{tryOwn('phrase-try-mid')}</div>

                        <WorkbookCard page="phrase" slug={p.slug} />

                        {p.forms?.length > 0 && (
                            <section className={styles.phraseSection}>
                                <h2 className={styles.phraseH2} id="forms">Other ways to say it</h2>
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

                        <Suspense fallback={null}>
                            <PhraseSongLines word={p.ko} />
                        </Suspense>

                        {p.faq?.length > 0 && <Faq items={p.faq} title="Questions learners ask" inColumn />}

                        {related.length > 0 && (
                            <section className={styles.phraseSection}>
                                <h2 className={styles.phraseH2}>Related words</h2>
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
                    </div>

                    <aside className={styles.phraseRail}>
                        <div className={styles.railSticky}>
                            {tryOwn('phrase-try-rail')}
                            {deckCard('rail')}
                        </div>
                    </aside>
                </div>

                <AfterBreakdown
                    word={p.ko}
                    wordEn={p.meaning}
                    sentence={presets[start]?.sentence || p.ko}
                />

                <Suspense fallback={null}>
                    <ProofReviews revalidate={revalidate} />
                </Suspense>

                <PopularWords exclude={p.slug} />
                <PopularSayings />
                <PopularSongs lang="ko" />

                <FinalCta source="phrase_page" title={`Heard ${p.ko} in a drama or a song?`}>
                    <p className={styles.finalSub}>Paste the whole line. Hanbok explains every word in it.</p>
                    <PasteBox lang="ko" source="phrase_page" id="phrase-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
            <StickyTry source="phrase_page" paste="ko" title={`See ${p.ko} in your own line`} />
        </LearnShell>
    );
}
