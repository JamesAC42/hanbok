import Link from 'next/link';
import PopularJaWords from '@/components/phrases/PopularJaWords';
import PopularSongs from '@/components/lyrics/PopularSongs';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import Example from '@/components/learn/Example';
import Mascot from '@/components/Mascot';
import TryCard from '@/components/phrases/TryCard';
import SayIt from '@/components/phrases/SayIt';
import SaveWord from '@/components/adlanding/SaveWord';
import DeckCard from '@/components/phrases/DeckCard';
import RememberPhrase from '@/components/phrases/RememberPhrase';
import { phrasePresets, richest, shortest, whyFor, deckWords } from '@/components/phrases/presets';
import PasteBox from '@/components/adlanding/PasteBox';
import StickyTry from '@/components/adlanding/StickyTry';
import HeroArtPreload from '@/components/adlanding/HeroArtPreload';
import { Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { ProofReviews } from '@/components/adlanding/ProofReviews';
import { jaPhrases, getJaPhrase, jaPhraseHref, CATEGORIES } from '@/content/japanese-phrases';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import al from '@/styles/pages/adlanding.module.scss';

export const dynamicParams = false;

export function generateStaticParams() {
    return jaPhrases.map(({ slug }) => ({ slug }));
}

const REGISTER = {
    casual: 'Casual: friends, family and people younger than you',
    polite: 'Polite: safe with most people',
    formal: 'Formal: customers, strangers, work',
    any: 'Fine in most situations',
    rude: 'Rude: can easily offend, mostly heard in anime and fights',
};

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// The spellings people search for (michoso, kamnida), said once in the text so
// a search for them finds the page. Romanized only, without the main one.
const alsoSpelled = (p) => [...new Set((p.aka || [])
    .filter((a) => /^[a-z][a-z' -]*$/i.test(a) && a.toLowerCase() !== p.roman.toLowerCase()))].slice(0, 8);

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const p = getJaPhrase(slug);
    if (!p) return {};
    const title = `${cap(p.roman)} (${p.ja}) Meaning in Japanese: What It Means + Examples`;
    const description = `What does ${p.roman} (${p.ja}) mean in Japanese? ${p.meaning}. When people say it, who you can say it to, and example sentences with furigana you can tap to break down.`;
    const url = jaPhraseHref(p);
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export default async function JapanesePhrasePage({ params }) {
    const { slug } = await params;
    const p = getJaPhrase(slug);
    if (!p) notFound();
    const url = `${SITE_URL}${jaPhraseHref(p)}`;
    const category = CATEGORIES.find((c) => c.key === p.category);
    const related = (p.related || []).map(getJaPhrase).filter(Boolean);
    const presets = phrasePresets(p.examples, 'ja');
    const start = presets.length ? richest(presets) : 0;
    const deck = deckWords(
        { w: p.ja, en: p.meaning },
        (p.forms || []).map((f) => ({ w: f.ja, en: f.en })),
        related.map((r) => ({ w: r.ja, en: r.meaning })),
    );
    const deckCard = (spot) => deck.length > 2 && <DeckCard word={p.ja} words={deck} lang="ja" source="ja_phrase_page" spot={spot} />;

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'DefinedTerm',
            name: p.ja,
            alternateName: [p.kana, p.roman, ...(p.aka || [])].filter((n) => n && n !== p.ja),
            description: p.meaning,
            url,
            inLanguage: 'ja',
            inDefinedTermSet: { '@type': 'DefinedTermSet', name: 'Hanbok Japanese words', url: `${SITE_URL}/japanese/phrases` },
        },
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Japanese words', item: `${SITE_URL}/japanese/phrases` },
                { '@type': 'ListItem', position: 2, name: `${p.ja} (${p.roman})`, item: url },
            ],
        },
        p.faq?.length && {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: p.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
    ].filter(Boolean);

    const tryOwn = (id) => (
        <div className={al.railCard}>
            <h2 className={al.railTitle}>Heard <span lang="ja">{p.ja}</span> somewhere?</h2>
            <p className={al.railText}>Paste the whole line from the anime, song or chat. Hanbok explains every word and the grammar in it, with furigana.</p>
            <PasteBox lang="ja" source="ja_phrase_page_rail" id={id} placeholder="Paste a Japanese line" />
            <p className={al.railFine}>Free, no sign-up for your first breakdowns.</p>
        </div>
    );

    return (
        <LearnShell bleed>
            <JsonLd data={structuredData} />
            <div className={al.page}>
                <section className={`${al.phraseHero} ${al.sceneJa}`}>
                    <HeroArtPreload scene="ja" />
                    <RememberPhrase ko={p.ja} en={p.meaning} lang="ja" />
                    <div className={al.phraseHeroInner}>
                        <div className={al.phraseAnswer}>
                            <nav className={al.crumbs} aria-label="Breadcrumb">
                                <Link href="/japanese/phrases">Japanese words</Link> <span aria-hidden="true">›</span>{' '}
                                {category && <><Link href={`/japanese/phrases#${category.key}`}>{category.title}</Link> <span aria-hidden="true">›</span> </>}
                                <span lang="ja">{p.ja}</span>
                            </nav>
                            <h1 className={al.phraseQ}>What does <span lang="ja">{p.ja}</span> ({p.roman}) mean in Japanese?</h1>
                            <p className={al.phraseWord}>
                                <b lang="ja">{p.kana !== p.ja ? <ruby className={al.heroRuby}>{p.ja}<rt>{p.kana}</rt></ruby> : p.ja}</b>
                                <span>{p.roman}</span>
                            </p>
                            <p className={al.phraseMeaning}>{p.meaning}</p>
                            <div className={al.phraseMeta}>
                                <SayIt text={p.ja} lang="ja" translation={p.meaning} source="ja_phrase_page" sentence={shortest(presets)} />
                                <SaveWord ko={p.ja} en={p.meaning} lang="ja" />
                                <span className={al.register}>{REGISTER[p.register]}</span>
                            </div>
                        </div>
                        <div className={al.phraseCard}>
                            <Mascot pose="wave" size={86} label="" className={al.heroMascot} />
                            <p className={al.phraseCardLabel}>See it in a real sentence</p>
                            {presets.length > 0
                                ? <TryCard word={p.ja} register={p.register} why={whyFor(p.ja, p.register)} presets={presets} start={start} lang="ja" source="ja_phrase_page_top" />
                                : <div className={al.demo}><PasteBox lang="ja" source="ja_phrase_page_top" id="live-demo" placeholder="Paste a Japanese sentence" /></div>}
                        </div>
                    </div>
                </section>

                <div className={al.phraseBody}>
                    <div className={al.phraseMain}>
                        <div className={al.answer}><p>{p.intro}</p></div>
                        {alsoSpelled(p).length > 0 && <p className={al.alsoSpelled}>Also spelled {alsoSpelled(p).join(', ')}</p>}

                        <section className={al.phraseSection}>
                            <h2 className={al.phraseH2} id="how-to-use">How to use <span lang="ja">{p.ja}</span></h2>
                            <ol className={al.usage}>
                                {p.usage.map((para) => <li key={para}>{para}</li>)}
                            </ol>
                            {p.literal && (
                                <p className={al.origin} id="origin"><b>Where it comes from</b>{p.literal}</p>
                            )}
                        </section>

                        <section className={al.phraseSection}>
                            <h2 className={al.phraseH2} id="examples">Examples</h2>
                            <p className={al.phraseDek}>Tap a word to see what it means. Break down a line to get the grammar too.</p>
                            {p.examples.map((ex) => (
                                <div key={ex.en} className={al.phraseExample}>
                                    {ex.context && <p className={al.phraseContext}>{ex.context}</p>}
                                    <Example words={ex.words} translation={ex.en} note={ex.romaji} lang="ja" source="ja_phrase_page_example" cta="Break this down" />
                                </div>
                            ))}
                        </section>

                        <div className={al.railInline}>{deckCard('inline')}</div>

                        <div className={al.railInline}>{tryOwn('ja-phrase-try-mid')}</div>

                        {p.forms?.length > 0 && (
                            <section className={al.phraseSection}>
                                <h2 className={al.phraseH2} id="forms">Other ways to say it</h2>
                                <ul className={al.forms}>
                                    {p.forms.map((f) => (
                                        <li key={f.ja}>
                                            <b lang="ja">{f.ja}</b>
                                            <span>{f.en}</span>
                                            {f.note && <small>{f.note}</small>}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}

                        <p className={al.phraseDek} style={{ marginTop: '1.5rem' }}>
                            Learning the grammar too? The <Link href="/japanese/grammar">Japanese grammar list</Link> explains
                            particles, verb forms and patterns from JLPT N5 to N3.
                        </p>

                        {p.faq?.length > 0 && <Faq items={p.faq} title="Questions learners ask" inColumn />}

                        {related.length > 0 && (
                            <section className={al.phraseSection}>
                                <h2 className={al.phraseH2}>Related words</h2>
                                <ul className={al.related}>
                                    {related.map((r) => (
                                        <li key={r.slug}>
                                            <Link href={jaPhraseHref(r)}>
                                                <b lang="ja">{r.ja}</b>
                                                <small>{r.roman}</small>
                                                <span>{r.meaning}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </div>

                    <aside className={al.phraseRail}>
                        <div className={al.railSticky}>
                            {tryOwn('ja-phrase-try-rail')}
                            {deckCard('rail')}
                        </div>
                    </aside>
                </div>

                <Suspense fallback={null}>
                    <ProofReviews />
                </Suspense>

                <PopularJaWords exclude={p.slug} />
                <PopularSongs lang="ja" />
                <FinalCta source="ja_phrase_page" title={`Heard ${p.ja} in an anime or a song?`}>
                    <p className={al.finalSub}>Paste the whole line. Hanbok explains every word in it, with furigana.</p>
                    <PasteBox lang="ja" source="ja_phrase_page" id="ja-phrase-page-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
            <StickyTry source="ja_phrase_page" paste="ja" title={`See ${p.ja} in your own line`} />
        </LearnShell>
    );
}
