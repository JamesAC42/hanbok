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
import { zhSayings, getZhSaying, zhSayingHref, CATEGORIES } from '@/content/chinese-how-to-say';
import { getSaying, sayingHref } from '@/content/how-to-say';
import { getJaSaying, jaSayingHref } from '@/content/japanese-how-to-say';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import styles from '@/styles/pages/learn.module.scss';
import al from '@/styles/pages/adlanding.module.scss';

export const dynamicParams = false;

export function generateStaticParams() {
    return zhSayings.map(({ slug }) => ({ slug }));
}

const REGISTER = { casual: 'Casual', polite: 'Polite', formal: 'Formal', any: 'Any', rude: 'Rude' };
// The pill under the answer, as on the Japanese pages.
const REGISTER_PILL = {
    casual: 'Casual: friends, family and people younger than you',
    polite: 'Polite: safe with most people',
    formal: 'Formal: customers, strangers, work',
    any: 'Fine in most situations',
    rude: 'Rude: can easily offend',
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Characters with the pinyin on top.
const withReading = (zh, pinyin, className) => (pinyin ? <ruby className={className}>{zh}<rt>{pinyin}</rt></ruby> : zh);

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const s = getZhSaying(slug);
    if (!s) return {};
    // Long answers (full sentences) push the title past what Google shows, so drop the Chinese there.
    const full = `How to Say "${cap(s.english)}" in Chinese (${s.answer.zh})`;
    const title = s.seo?.title || (full.length > 56 ? `How to Say "${cap(s.english)}" in Chinese` : full);
    const description = s.seo?.description || `"${s.english}" in Chinese is ${s.answer.zh} (${s.answer.pinyin}). Casual, polite and formal ways to say it in Mandarin, when to use each, and example sentences with pinyin you can tap to break down.`;
    const url = zhSayingHref(s);
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export default async function ChineseSayingPage({ params }) {
    const { slug } = await params;
    const s = getZhSaying(slug);
    if (!s) notFound();
    const url = `${SITE_URL}${zhSayingHref(s)}`;
    const category = CATEGORIES.find((c) => c.key === s.category);
    const related = (s.related || []).map(getZhSaying).filter(Boolean);
    const korean = getSaying(s.slug);
    const japanese = getJaSaying(s.slug);
    const { zh } = s.answer;
    const register = s.ways.find((w) => w.zh === zh)?.register || 'any';

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'How to say it in Chinese', item: `${SITE_URL}/chinese/how-to-say` },
                { '@type': 'ListItem', position: 2, name: `How to say "${s.english}" in Chinese`, item: url },
            ],
        },
        s.faq?.length && {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: s.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
    ].filter(Boolean);

    const presets = phrasePresets(s.examples, 'zh');
    const start = presets.length ? richest(presets) : 0;
    const deck = deckWords(
        { w: zh, en: s.answer.en },
        s.ways.filter((w) => w.zh !== zh).map((w) => ({ w: w.zh, en: `${s.answer.en} (${(REGISTER[w.register] || w.register).toLowerCase()})` })),
        related.map((r) => ({ w: r.answer.zh, en: r.answer.en })),
    );
    const deckCard = (spot) => deck.length > 2 && <DeckCard word={zh} words={deck} lang="zh" source="zh_how_to_say" spot={spot} />;
    const tryOwn = (id) => (
        <div className={al.railCard}>
            <h2 className={al.railTitle}>Saw <span lang="zh">{zh}</span> somewhere?</h2>
            <p className={al.railText}>Paste the whole line from the drama, song or chat. Hanbok explains every word and the grammar in it, with pinyin.</p>
            <PasteBox lang="zh" source="zh_how_to_say_rail" id={id} placeholder="Paste a Chinese line" />
            <p className={al.railFine}>Free, no sign-up for your first breakdowns.</p>
        </div>
    );

    return (
        <LearnShell bleed>
            <JsonLd data={structuredData} />
            <div className={al.page}>
                <section className={`${al.phraseHero} ${al.sceneZh}`}>
                    <HeroArtPreload scene="zh" />
                    <RememberPhrase ko={zh} en={s.answer.en} lang="zh" />
                    <div className={al.phraseHeroInner}>
                        <div className={al.phraseAnswer}>
                            <nav className={al.crumbs} aria-label="Breadcrumb">
                                <Link href="/chinese/how-to-say">How to say it in Chinese</Link> <span aria-hidden="true">›</span>{' '}
                                {category && <><Link href={`/chinese/how-to-say#${category.key}`}>{category.title}</Link> <span aria-hidden="true">›</span> </>}
                                <span>{s.english}</span>
                            </nav>
                            <h1 className={al.phraseQ}>How to say &ldquo;{s.english}&rdquo; in Chinese</h1>
                            <p className={al.phraseWord}>
                                <b lang="zh">{withReading(zh, s.answer.pinyin, al.heroRuby)}</b>
                                <span>{s.answer.pinyin}</span>
                            </p>
                            <p className={al.phraseMeaning}>{s.answer.en}</p>
                            <div className={al.phraseMeta}>
                                <SayIt text={zh} lang="zh" translation={s.answer.en} source="zh_how_to_say" sentence={shortest(presets)} />
                                <span className={al.register}>{REGISTER_PILL[register] || REGISTER_PILL.any}</span>
                            </div>
                        </div>
                        {presets.length > 0 && (
                            <div className={al.phraseCard}>
                                <Mascot pose="wave" size={86} label="" className={al.heroMascot} />
                                <p className={al.phraseCardLabel}>See it in a real sentence</p>
                                <TryCard word={zh} register={register} why={whyFor(zh, register)} presets={presets} start={start} lang="zh" source="zh_how_to_say_top" />
                            </div>
                        )}
                    </div>
                </section>

                <div className={al.phraseBody}>
                    <div className={al.phraseMain}>
                        <div className={al.answer}><p>{s.intro}</p></div>

                        <section className={al.phraseSection}>
                            <h2 className={al.phraseH2} id="ways">Ways to say it</h2>
                            <div className={styles.tableWrap}>
                                <table className={styles.table}>
                                    <thead><tr><th>Chinese</th><th>Level</th><th>When to use it</th></tr></thead>
                                    <tbody>
                                        {s.ways.map((w) => (
                                            <tr key={w.zh}>
                                                <td>
                                                    <span lang="zh">{w.zh}</span>
                                                    <br /><small>{w.pinyin}</small>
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
                                    <Example words={ex.words} translation={ex.en} note={ex.pinyin} lang="zh" source="zh_how_to_say_example" cta="Break this down" />
                                </div>
                            ))}
                        </section>

                        <div className={al.railInline}>{deckCard('inline')}</div>

                        <div className={al.railInline}>{tryOwn('zh-how-to-say-try-mid')}</div>

                        <section className={al.phraseSection}>
                            <h2 className={al.phraseH2} id="tips">Tips</h2>
                            <ol className={al.usage}>
                                {s.tips.map((para) => <li key={para}>{para}</li>)}
                            </ol>
                            {korean && (
                                <p className={al.phraseDek}>
                                    Learning Korean too? Here is <Link href={sayingHref(korean)}>how to say &ldquo;{korean.english}&rdquo; in Korean</Link>.
                                </p>
                            )}
                            {japanese && (
                                <p className={al.phraseDek}>
                                    Learning Japanese too? Here is <Link href={jaSayingHref(japanese)}>how to say &ldquo;{japanese.english}&rdquo; in Japanese</Link>.
                                </p>
                            )}
                        </section>

                        {s.faq?.length > 0 && <Faq items={s.faq} title="Questions learners ask" inColumn />}

                        {related.length > 0 && (
                            <section className={al.phraseSection}>
                                <h2 className={al.phraseH2}>Say more in Chinese</h2>
                                <ul className={al.related}>
                                    {related.map((r) => (
                                        <li key={r.slug}>
                                            <Link href={zhSayingHref(r)}>
                                                <b lang="zh">{r.answer.zh}</b>
                                                <small>{r.answer.pinyin}</small>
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
                            {tryOwn('zh-how-to-say-try-rail')}
                            {deckCard('rail')}
                        </div>
                    </aside>
                </div>

                <Suspense fallback={null}>
                    <ProofReviews />
                </Suspense>

                <FinalCta source="zh_how_to_say" title={`Want to say more than ${zh}?`}>
                    <p className={al.finalSub}>Paste any Chinese line you saw. Hanbok explains every word in it, with pinyin.</p>
                    <PasteBox lang="zh" source="zh_how_to_say" id="zh-how-to-say-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
            <StickyTry source="zh_how_to_say" paste="zh" title={`See ${zh} in your own line`} />
        </LearnShell>
    );
}
