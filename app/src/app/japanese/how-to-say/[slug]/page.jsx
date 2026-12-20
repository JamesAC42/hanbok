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
import DeckCard from '@/components/phrases/DeckCard';
import RememberPhrase from '@/components/phrases/RememberPhrase';
import { phrasePresets, richest, shortest, whyFor, deckWords } from '@/components/phrases/presets';
import PasteBox from '@/components/adlanding/PasteBox';
import StickyTry from '@/components/adlanding/StickyTry';
import HeroArtPreload from '@/components/adlanding/HeroArtPreload';
import { Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { ProofReviews } from '@/components/adlanding/ProofReviews';
import { jaSayings, getJaSaying, jaSayingHref, CATEGORIES } from '@/content/japanese-how-to-say';
import { jaPhraseHref } from '@/content/japanese-phrases';
import { getSaying, sayingHref } from '@/content/how-to-say';
import { getZhSaying, zhSayingHref } from '@/content/chinese-how-to-say';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import styles from '@/styles/pages/learn.module.scss';
import al from '@/styles/pages/adlanding.module.scss';

export const dynamicParams = false;

export function generateStaticParams() {
    return jaSayings.map(({ slug }) => ({ slug }));
}

const REGISTER = { casual: 'Casual', polite: 'Polite', formal: 'Formal', any: 'Any', rude: 'Rude' };
// The pill under the answer, as on the Japanese word pages.
const REGISTER_PILL = {
    casual: 'Casual: friends, family and people younger than you',
    polite: 'Polite: safe with most people',
    formal: 'Formal: customers, strangers, work',
    any: 'Fine in most situations',
    rude: 'Rude: can easily offend',
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Kanji with its reading on top; kana-only words as they are.
const withReading = (ja, kana, className) => (kana && kana !== ja ? <ruby className={className}>{ja}<rt>{kana}</rt></ruby> : ja);

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const s = getJaSaying(slug);
    if (!s) return {};
    // Long answers (full sentences) push the title past what Google shows, so drop the Japanese there.
    const full = `How to Say "${cap(s.english)}" in Japanese (${s.answer.ja})`;
    const title = s.seo?.title || (full.length > 56 ? `How to Say "${cap(s.english)}" in Japanese` : full);
    const description = s.seo?.description || `"${s.english}" in Japanese is ${s.answer.ja} (${s.answer.roman}). Casual, polite and formal ways to say it, when to use each, and example sentences with furigana you can tap to break down.`;
    const url = jaSayingHref(s);
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export default async function JapaneseSayingPage({ params }) {
    const { slug } = await params;
    const s = getJaSaying(slug);
    if (!s) notFound();
    const url = `${SITE_URL}${jaSayingHref(s)}`;
    const category = CATEGORIES.find((c) => c.key === s.category);
    const related = (s.related || []).map(getJaSaying).filter(Boolean);
    const phraseLinks = s.ways.filter((w) => w.phrase);
    const korean = getSaying(s.slug);
    const chinese = getZhSaying(s.slug);
    const { ja } = s.answer;
    const register = s.ways.find((w) => w.ja === ja)?.register || 'any';

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'How to say it in Japanese', item: `${SITE_URL}/japanese/how-to-say` },
                { '@type': 'ListItem', position: 2, name: `How to say "${s.english}" in Japanese`, item: url },
            ],
        },
        s.faq?.length && {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: s.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
    ].filter(Boolean);

    const presets = phrasePresets(s.examples, 'ja');
    const start = presets.length ? richest(presets) : 0;
    const deck = deckWords(
        { w: ja, en: s.answer.en },
        s.ways.filter((w) => w.ja !== ja).map((w) => ({ w: w.ja, en: `${s.answer.en} (${(REGISTER[w.register] || w.register).toLowerCase()})` })),
        related.map((r) => ({ w: r.answer.ja, en: r.answer.en })),
    );
    const deckCard = (spot) => deck.length > 2 && <DeckCard word={ja} words={deck} lang="ja" source="ja_how_to_say" spot={spot} />;
    const tryOwn = (id) => (
        <div className={al.railCard}>
            <h2 className={al.railTitle}>Saw <span lang="ja">{ja}</span> somewhere?</h2>
            <p className={al.railText}>Paste the whole line from the anime, song or chat. Hanbok explains every word and the grammar in it, with furigana.</p>
            <PasteBox lang="ja" source="ja_how_to_say_rail" id={id} placeholder="Paste a Japanese line" />
            <p className={al.railFine}>Free, no sign-up for your first breakdowns.</p>
        </div>
    );

    return (
        <LearnShell bleed>
            <JsonLd data={structuredData} />
            <div className={al.page}>
                <section className={`${al.phraseHero} ${al.sceneJa}`}>
                    <HeroArtPreload scene="ja" />
                    <RememberPhrase ko={ja} en={s.answer.en} lang="ja" />
                    <div className={al.phraseHeroInner}>
                        <div className={al.phraseAnswer}>
                            <nav className={al.crumbs} aria-label="Breadcrumb">
                                <Link href="/japanese/how-to-say">How to say it in Japanese</Link> <span aria-hidden="true">›</span>{' '}
                                {category && <><Link href={`/japanese/how-to-say#${category.key}`}>{category.title}</Link> <span aria-hidden="true">›</span> </>}
                                <span>{s.english}</span>
                            </nav>
                            <h1 className={al.phraseQ}>How to say &ldquo;{s.english}&rdquo; in Japanese</h1>
                            <p className={al.phraseWord}>
                                <b lang="ja">{withReading(ja, s.answer.kana, al.heroRuby)}</b>
                                <span>{s.answer.roman}</span>
                            </p>
                            <p className={al.phraseMeaning}>{s.answer.en}</p>
                            <div className={al.phraseMeta}>
                                <SayIt text={ja} lang="ja" translation={s.answer.en} source="ja_how_to_say" sentence={shortest(presets)} />
                                <span className={al.register}>{REGISTER_PILL[register] || REGISTER_PILL.any}</span>
                            </div>
                        </div>
                        {presets.length > 0 && (
                            <div className={al.phraseCard}>
                                <Mascot pose="wave" size={86} label="" className={al.heroMascot} />
                                <p className={al.phraseCardLabel}>See it in a real sentence</p>
                                <TryCard word={ja} register={register} why={whyFor(ja, register)} presets={presets} start={start} lang="ja" source="ja_how_to_say_top" />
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
                                    <thead><tr><th>Japanese</th><th>Level</th><th>When to use it</th></tr></thead>
                                    <tbody>
                                        {s.ways.map((w) => (
                                            <tr key={`${w.ja}-${w.kana}`}>
                                                <td>
                                                    <span lang="ja">{withReading(w.ja, w.kana)}</span>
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
                                    <Example words={ex.words} translation={ex.en} note={ex.romaji} lang="ja" source="ja_how_to_say_example" cta="Break this down" />
                                </div>
                            ))}
                        </section>

                        <div className={al.railInline}>{deckCard('inline')}</div>

                        <div className={al.railInline}>{tryOwn('ja-how-to-say-try-mid')}</div>

                        <section className={al.phraseSection}>
                            <h2 className={al.phraseH2} id="tips">Tips</h2>
                            <ol className={al.usage}>
                                {s.tips.map((para) => <li key={para}>{para}</li>)}
                            </ol>
                            {phraseLinks.length > 0 && (
                                <p className={al.phraseDek}>
                                    More on {phraseLinks.map((w, i) => (
                                        <span key={`${w.ja}-${w.kana}`}>
                                            {i > 0 && (i === phraseLinks.length - 1 ? ' and ' : ', ')}
                                            <Link href={jaPhraseHref(w.phrase)} lang="ja">{w.phrase.ja}</Link>
                                        </span>
                                    ))}{' '}in our Japanese word guides.
                                </p>
                            )}
                            {korean && (
                                <p className={al.phraseDek}>
                                    Learning Korean too? Here is <Link href={sayingHref(korean)}>how to say &ldquo;{korean.english}&rdquo; in Korean</Link>.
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
                                <h2 className={al.phraseH2}>Say more in Japanese</h2>
                                <ul className={al.related}>
                                    {related.map((r) => (
                                        <li key={r.slug}>
                                            <Link href={jaSayingHref(r)}>
                                                <b lang="ja">{r.answer.ja}</b>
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
                            {tryOwn('ja-how-to-say-try-rail')}
                            {deckCard('rail')}
                        </div>
                    </aside>
                </div>

                <Suspense fallback={null}>
                    <ProofReviews />
                </Suspense>

                <PopularJaWords />
                <PopularSongs lang="ja" />
                <FinalCta source="ja_how_to_say" title={`Want to say more than ${ja}?`}>
                    <p className={al.finalSub}>Paste any Japanese line you saw. Hanbok explains every word in it, with furigana.</p>
                    <PasteBox lang="ja" source="ja_how_to_say" id="ja-how-to-say-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
            <StickyTry source="ja_how_to_say" paste="ja" title={`See ${ja} in your own line`} />
        </LearnShell>
    );
}
