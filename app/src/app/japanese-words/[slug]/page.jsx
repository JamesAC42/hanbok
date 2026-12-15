import Link from 'next/link';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import Example from '@/components/learn/Example';
import LiveDemo from '@/components/adlanding/LiveDemo';
import PasteBox from '@/components/adlanding/PasteBox';
import StickyTry from '@/components/adlanding/StickyTry';
import { Hero, Reviews, FinalCta } from '@/components/adlanding/LandingParts';
import { getProof } from '@/lib/proof';
import { demoFromExamples } from '@/lib/demo';
import { jaWordLists, getJaWordList, jaWordListHref } from '@/content/japanese-words';
import { jaPhraseHref } from '@/content/japanese-phrases';
import { jaSayingHref } from '@/content/japanese-how-to-say';
import { getWordList, wordListHref } from '@/content/korean-words';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';
import al from '@/styles/pages/adlanding.module.scss';
import kw from '@/styles/pages/koreanWords.module.scss';

export const dynamicParams = false;

export function generateStaticParams() {
    return jaWordLists.map(({ slug }) => ({ slug }));
}

const sectionId = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const list = getJaWordList(slug);
    if (!list) return {};
    const { title, description } = list.seo;
    const url = jaWordListHref(list);
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
}

// A word's own page, if we have one: the word guide first, then the how-to-say page.
function WordLink({ word }) {
    if (word.phrase) return <Link href={jaPhraseHref(word.phrase)}>More on {word.phrase.ja}</Link>;
    if (word.saying) return <Link href={jaSayingHref(word.saying)}>How to say {word.saying.english}</Link>;
    return null;
}

// The reading goes on top only when the word has kanji in it.
const written = (w) => (w.kana && w.kana !== w.ja && /[一-鿿々]/.test(w.ja) ? <ruby>{w.ja}<rt>{w.kana}</rt></ruby> : w.ja);

export default async function JapaneseWordListPage({ params }) {
    const { slug } = await params;
    const list = getJaWordList(slug);
    if (!list) notFound();
    const url = `${SITE_URL}${jaWordListHref(list)}`;
    const related = (list.related || []).map(getJaWordList).filter(Boolean);
    const korean = getWordList(list.slug);
    const presets = demoFromExamples(list.examples, { lang: 'ja' });
    const { stats } = await getProof();

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Japanese word lists', item: `${SITE_URL}/japanese-words` },
                { '@type': 'ListItem', position: 2, name: list.topic, item: url },
            ],
        },
        {
            '@context': 'https://schema.org',
            '@type': 'DefinedTermSet',
            name: list.topic,
            url,
            hasDefinedTerm: list.sections.flatMap((s) => s.words).map((w) => ({
                '@type': 'DefinedTerm',
                name: w.ja,
                alternateName: [w.kana, w.roman].filter((n) => n && n !== w.ja),
                description: w.en,
                inLanguage: 'ja',
            })),
        },
        list.faq?.length && {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: list.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
    ].filter(Boolean);

    return (
        <LearnShell bleed>
            <JsonLd data={structuredData} />
            <div className={al.page}>
                <Hero
                    scene="ja"
                    mascot="wave"
                    title={(
                        <>
                            <nav className={al.crumbs} aria-label="Breadcrumb">
                                <Link href="/japanese-words">Japanese word lists</Link> <span aria-hidden="true">›</span>{' '}
                                <span>{list.topic}</span>
                            </nav>
                            <h1 className={al.phraseQ}>{list.h1}</h1>
                            <p className={`${al.phraseWord} ${kw.heroWords}`}><b lang="ja">{list.answer.ja}</b><span>{list.answer.roman}</span></p>
                            <p className={al.phraseMeaning}>{list.answer.en}</p>
                        </>
                    )}
                >
                    {presets.length > 0
                        ? <LiveDemo presets={presets} lang="ja" source="japanese_words_top" />
                        : <PasteBox lang="ja" source="japanese_words_top" id="live-demo" placeholder="Paste a Japanese sentence" />}
                </Hero>

                <div className={al.answer}><p>{list.intro}</p></div>

                <div className={al.articleBody}>
                    <article className={styles.article}>
                        <div className={styles.prose}>
                            <nav className={`${styles.chipRow} ${own.jumpNav}`} aria-label="Jump to a section">
                                {list.sections.map((s) => (
                                    <a key={s.title} href={`#${sectionId(s.title)}`} className={`${styles.filterChip} ${own.jump}`}>{s.title}</a>
                                ))}
                            </nav>

                            {list.sections.map((s) => (
                                <section key={s.title}>
                                    <h2 id={sectionId(s.title)}>{s.title}</h2>
                                    {s.note && <p className={kw.sectionNote}>{s.note}</p>}
                                    <ul className={kw.words}>
                                        {s.words.map((w) => (
                                            <li key={`${w.ja}-${w.kana}-${w.en}`} className={kw.word}>
                                                <span className={kw.ko} lang="ja">{written(w)}</span>
                                                <span className={kw.en}>{w.en}</span>
                                                <span className={kw.roman}>{w.roman}</span>
                                                {(w.note || w.phrase || w.saying) && (
                                                    <p className={kw.note}>
                                                        {w.note}
                                                        {(w.phrase || w.saying) && <>{w.note && ' '}<WordLink word={w} /></>}
                                                    </p>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            ))}

                            <h2 id="examples">Examples</h2>
                            <p>Tap a word to see what it means and save it to your flashcards.</p>
                            {list.examples.map((ex) => (
                                <div key={ex.en} className={own.example}>
                                    {ex.context && <p className={own.context}>{ex.context}</p>}
                                    <Example words={ex.words} translation={ex.en} note={ex.romaji} lang="ja" source="japanese_words_example" cta="Break this down" />
                                </div>
                            ))}

                            <h2 id="tips">Tips</h2>
                            {list.tips.map((para) => <p key={para}>{para}</p>)}
                            {korean && (
                                <p>Learning Korean too? See <Link href={wordListHref(korean)}>{korean.topic.toLowerCase()}</Link>.</p>
                            )}
                        </div>

                        {list.faq?.length > 0 && (
                            <section className={styles.faq}>
                                <h2 className={styles.sectionTitle} id="faq">Questions learners ask</h2>
                                {list.faq.map(({ q, a }) => (
                                    <details key={q} className={styles.faqItem}>
                                        <summary>{q}</summary>
                                        <p>{a}</p>
                                    </details>
                                ))}
                            </section>
                        )}

                        {list.sayings.length > 0 && (
                            <section>
                                <h2 className={styles.sectionTitle}>Say it in Japanese</h2>
                                <ul className={styles.cards}>
                                    {list.sayings.map((s) => (
                                        <li key={s.slug}>
                                            <Link href={jaSayingHref(s)} className={styles.card}>
                                                <span className={styles.cardTitle}>{s.english}</span>
                                                <span className={styles.cardDek} lang="ja">{s.answer.ja} ({s.answer.roman})</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}

                        {related.length > 0 && (
                            <section>
                                <h2 className={styles.sectionTitle}>More Japanese word lists</h2>
                                <ul className={styles.cards}>
                                    {related.map((r) => (
                                        <li key={r.slug}>
                                            <Link href={jaWordListHref(r)} className={styles.card}>
                                                <span className={styles.cardTitle}>{r.topic}</span>
                                                <span className={styles.cardDek} lang="ja">{r.answer.ja}</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </article>
                </div>

                <Reviews stats={stats} />

                <FinalCta source="japanese_words" title="Heard one of these in an anime?">
                    <p className={al.finalSub}>Paste the line. Hanbok explains every word in it, with furigana.</p>
                    <PasteBox lang="ja" source="japanese_words" id="japanese-words-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
            <StickyTry source="japanese_words" title="Break down a line with these words" />
        </LearnShell>
    );
}
