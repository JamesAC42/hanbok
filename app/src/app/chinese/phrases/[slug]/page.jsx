import Link from 'next/link';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import Example from '@/components/learn/Example';
import Mascot from '@/components/Mascot';
import TryCard from '@/components/phrases/TryCard';
import SayIt from '@/components/phrases/SayIt';
import DeckCard from '@/components/phrases/DeckCard';
import RememberPhrase from '@/components/phrases/RememberPhrase';
import { phrasePresets, richest, shortest, whyFor, deckWords } from '@/components/phrases/presets';
import PasteBox from '@/components/adlanding/PasteBox';
import StickyTry from '@/components/adlanding/StickyTry';
import HeroArtPreload from '@/components/adlanding/HeroArtPreload';
import { Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { ProofReviews } from '@/components/adlanding/ProofReviews';
import { zhPhrases, getZhPhrase, zhPhraseHref, CATEGORIES } from '@/content/chinese-phrases';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import al from '@/styles/pages/adlanding.module.scss';

export const dynamicParams = false;

export function generateStaticParams() {
    return zhPhrases.map(({ slug }) => ({ slug }));
}

const REGISTER = {
    casual: 'Casual: friends, family and people younger than you',
    polite: 'Polite: safe with most people',
    formal: 'Formal: customers, strangers, work',
    any: 'Fine in most situations',
    rude: 'Rude or vulgar: can easily offend, keep it to close friends',
};

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Number and letter slang (666, 520, emo) is written the same in Chinese: don't say it twice.
const sameWord = (p) => p.zh.toLowerCase() === p.roman.toLowerCase();

// Characters with the pinyin on top.
const withReading = (zh, pinyin, className) => (pinyin && pinyin !== zh ? <ruby className={className}>{zh}<rt>{pinyin}</rt></ruby> : zh);

// The spellings people search for (michoso, kamnida), said once in the text so
// a search for them finds the page. Romanized only, without the main one.
const alsoSpelled = (p) => [...new Set((p.aka || [])
    .filter((a) => /^[a-z][a-z' -]*$/i.test(a) && a.toLowerCase() !== p.roman.toLowerCase()))].slice(0, 8);

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const p = getZhPhrase(slug);
    if (!p) return {};
    const title = `${sameWord(p) ? cap(p.roman) : `${cap(p.roman)} (${p.zh})`} Meaning in Chinese: What It Means + Examples`;
    const description = `What does ${p.roman} (${sameWord(p) ? p.pinyin : `${p.zh}, ${p.pinyin}`}) mean in Chinese? ${p.meaning}. When to use it, with examples in pinyin.`;
    const url = zhPhraseHref(p);
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export default async function ChinesePhrasePage({ params }) {
    const { slug } = await params;
    const p = getZhPhrase(slug);
    if (!p) notFound();
    const url = `${SITE_URL}${zhPhraseHref(p)}`;
    const category = CATEGORIES.find((c) => c.key === p.category);
    const related = (p.related || []).map(getZhPhrase).filter(Boolean);
    const presets = phrasePresets(p.examples, 'zh');
    const start = presets.length ? richest(presets) : 0;
    const deck = deckWords(
        { w: p.zh, en: p.meaning },
        (p.forms || []).map((f) => ({ w: f.zh, en: f.en })),
        related.map((r) => ({ w: r.zh, en: r.meaning })),
    );
    const deckCard = (spot) => deck.length > 2 && <DeckCard word={p.zh} words={deck} lang="zh" source="zh_phrase_page" spot={spot} />;

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'DefinedTerm',
            name: p.zh,
            alternateName: [p.pinyin, p.roman, ...(p.aka || [])].filter((n) => n && n !== p.zh),
            description: p.meaning,
            url,
            inLanguage: 'zh',
            inDefinedTermSet: { '@type': 'DefinedTermSet', name: 'Hanbok Chinese words', url: `${SITE_URL}/chinese/phrases` },
        },
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Chinese words', item: `${SITE_URL}/chinese/phrases` },
                { '@type': 'ListItem', position: 2, name: sameWord(p) ? p.zh : `${p.zh} (${p.roman})`, item: url },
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
            <h2 className={al.railTitle}>Heard <span lang="zh">{p.zh}</span> somewhere?</h2>
            <p className={al.railText}>Paste the whole line from the drama, song or chat. Hanbok explains every word and the grammar in it, with pinyin.</p>
            <PasteBox lang="zh" source="zh_phrase_page_rail" id={id} placeholder="Paste a Chinese line" />
            <p className={al.railFine}>Free, no sign-up for your first breakdowns.</p>
        </div>
    );

    return (
        <LearnShell bleed>
            <JsonLd data={structuredData} />
            <div className={al.page}>
                <section className={`${al.phraseHero} ${al.sceneZh}`}>
                    <HeroArtPreload scene="zh" />
                    <RememberPhrase ko={p.zh} en={p.meaning} lang="zh" />
                    <div className={al.phraseHeroInner}>
                        <div className={al.phraseAnswer}>
                            <nav className={al.crumbs} aria-label="Breadcrumb">
                                <Link href="/chinese/phrases">Chinese words</Link> <span aria-hidden="true">›</span>{' '}
                                {category && <><Link href={`/chinese/phrases#${category.key}`}>{category.title}</Link> <span aria-hidden="true">›</span> </>}
                                <span lang="zh">{p.zh}</span>
                            </nav>
                            <h1 className={al.phraseQ}>What does <span lang="zh">{p.zh}</span>{!sameWord(p) && ` (${p.roman})`} mean in Chinese?</h1>
                            <p className={al.phraseWord}>
                                <b lang="zh">{withReading(p.zh, p.pinyin, al.heroRuby)}</b>
                                <span>{p.pinyin}</span>
                            </p>
                            <p className={al.phraseMeaning}>{p.meaning}</p>
                            <div className={al.phraseMeta}>
                                <SayIt text={p.zh} lang="zh" translation={p.meaning} source="zh_phrase_page" sentence={shortest(presets)} />
                                <span className={al.register}>{REGISTER[p.register]}</span>
                            </div>
                        </div>
                        <div className={al.phraseCard}>
                            <Mascot pose="wave" size={86} label="" className={al.heroMascot} />
                            <p className={al.phraseCardLabel}>See it in a real sentence</p>
                            {presets.length > 0
                                ? <TryCard word={p.zh} register={p.register} why={whyFor(p.zh, p.register)} presets={presets} start={start} lang="zh" source="zh_phrase_page_top" />
                                : <div className={al.demo}><PasteBox lang="zh" source="zh_phrase_page_top" id="live-demo" placeholder="Paste a Chinese sentence" /></div>}
                        </div>
                    </div>
                </section>

                <div className={al.phraseBody}>
                    <div className={al.phraseMain}>
                        <div className={al.answer}><p>{p.intro}</p></div>
                        {alsoSpelled(p).length > 0 && <p className={al.alsoSpelled}>Also spelled {alsoSpelled(p).join(', ')}</p>}

                        <section className={al.phraseSection}>
                            <h2 className={al.phraseH2} id="how-to-use">How to use <span lang="zh">{p.zh}</span></h2>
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
                                    <Example words={ex.words} translation={ex.en} note={ex.pinyin} lang="zh" source="zh_phrase_page_example" cta="Break this down" />
                                </div>
                            ))}
                        </section>

                        <div className={al.railInline}>{deckCard('inline')}</div>

                        <div className={al.railInline}>{tryOwn('zh-phrase-try-mid')}</div>

                        {p.forms?.length > 0 && (
                            <section className={al.phraseSection}>
                                <h2 className={al.phraseH2} id="forms">Other ways to say it</h2>
                                <ul className={al.forms}>
                                    {p.forms.map((f) => (
                                        <li key={f.zh}>
                                            <b lang="zh">{f.zh}</b>
                                            <span>{f.en}</span>
                                            {f.note && <small>{f.note}</small>}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}

                        <p className={al.phraseDek} style={{ marginTop: '1.5rem' }}>
                            Want to say something instead? See <Link href="/chinese/how-to-say">how to say it in Chinese</Link>,
                            from hello and thank you to I miss you.
                        </p>

                        {p.faq?.length > 0 && <Faq items={p.faq} title="Questions learners ask" inColumn />}

                        {related.length > 0 && (
                            <section className={al.phraseSection}>
                                <h2 className={al.phraseH2}>Related words</h2>
                                <ul className={al.related}>
                                    {related.map((r) => (
                                        <li key={r.slug}>
                                            <Link href={zhPhraseHref(r)}>
                                                <b lang="zh">{r.zh}</b>
                                                <small>{r.pinyin}</small>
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
                            {tryOwn('zh-phrase-try-rail')}
                            {deckCard('rail')}
                        </div>
                    </aside>
                </div>

                <Suspense fallback={null}>
                    <ProofReviews />
                </Suspense>

                <FinalCta source="zh_phrase_page" title={`Heard ${p.zh} in a drama or a song?`}>
                    <p className={al.finalSub}>Paste the whole line. Hanbok explains every word in it, with pinyin.</p>
                    <PasteBox lang="zh" source="zh_phrase_page" id="zh-phrase-page-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
            <StickyTry source="zh_phrase_page" paste="zh" title={`See ${p.zh} in your own line`} />
        </LearnShell>
    );
}
