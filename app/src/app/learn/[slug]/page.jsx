import Link from 'next/link';
import PopularSayings from '@/components/phrases/PopularSayings';
import PopularWords from '@/components/phrases/PopularWords';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import Quiz from '@/components/learn/Quiz';
import MarkRead from '@/components/learn/MarkRead';
import LiveDemo from '@/components/adlanding/LiveDemo';
import PasteBox from '@/components/adlanding/PasteBox';
import StickyTry from '@/components/adlanding/StickyTry';
import { Hero, FinalCta } from '@/components/adlanding/LandingParts';
import { ProofReviews } from '@/components/adlanding/ProofReviews';
import { KO_PRESETS, JA_PRESETS } from '@/content/adlanding/presets';
import { heroPresets } from '@/components/learn/heroPresets';
import ArticleToc from '@/components/learn/ArticleToc';
import Mascot from '@/components/Mascot';
import WorkbookCard from '@/components/workbook/WorkbookCard';
import { articles, getArticle, TOPICS } from '@/content/learn';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import { learnArticleJsonLd } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';
import al from '@/styles/pages/adlanding.module.scss';

export const dynamicParams = false;

// Sections after the body that "On this page" also lists.
const TOC_EXTRA = [{ id: 'quiz', text: 'Check yourself' }, { id: 'faq', text: 'Questions learners ask' }];

export function generateStaticParams() {
    return articles.map(({ meta }) => ({ slug: meta.slug }));
}

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const article = getArticle(slug);
    if (!article) return {};
    const { meta } = article;
    const url = `/learn/${meta.slug}`;
    return {
        title: meta.title,
        description: meta.description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title: meta.title, description: meta.description, siteName: SITE_NAME, publishedTime: meta.published },
        twitter: { card: 'summary_large_image', title: meta.title, description: meta.description },
    };
}

const formatDate = (iso) => (iso
    ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    : null);

export default async function LearnArticle({ params }) {
    const { slug } = await params;
    const article = getArticle(slug);
    if (!article) notFound();
    const { meta, Body, quiz, faq } = article;
    const url = `${SITE_URL}/learn/${meta.slug}`;
    const at = articles.findIndex((a) => a.meta.slug === meta.slug);
    const more = [1, 2, 3].map((i) => articles[(at + i) % articles.length]).filter((a) => a.meta.slug !== meta.slug);
    const topic = TOPICS.find((t) => t.key === meta.topic);
    const ja = meta.language === 'ja';
    // The lesson's own sentences; the shared samples only for a lesson without picks.
    const presets = heroPresets(slug, Body) || (ja ? JA_PRESETS : KO_PRESETS);

    const structuredData = [
        learnArticleJsonLd(meta, url),
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Learn', item: `${SITE_URL}/learn` },
                { '@type': 'ListItem', position: 2, name: meta.shortTitle, item: url },
            ],
        },
        faq?.length && {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
    ].filter(Boolean);

    return (
        <LearnShell bleed>
            <JsonLd data={structuredData} />
            <div className={al.page}>
                <Hero
                    scene={ja ? 'ja' : 'ko'}
                    mascot={ja ? 'wave' : 'teach'}
                    title={(
                        <>
                            <nav className={al.crumbs} aria-label="Breadcrumb">
                                <Link href="/learn">Learn</Link> <span aria-hidden="true">›</span>{' '}
                                {topic && <><Link href={`/learn#${topic.key}`}>{topic.title}</Link> <span aria-hidden="true">›</span> </>}
                                <span lang={meta.language}>{meta.shortTitle}</span>
                            </nav>
                            <h1 className={`${al.heroTitle} ${al.heroTitleSm}`} lang={meta.language}>{meta.title}</h1>
                            <p className={al.heroSub}>{meta.description}</p>
                            <ul className={al.heroFacts}>
                                <li>{meta.level}</li>
                                <li>{meta.minutes} min read{quiz?.length ? ` + ${quiz.length}-question quiz` : ''}</li>
                                <li>Updated <time dateTime={meta.updated || meta.published}>{formatDate(meta.updated || meta.published)}</time></li>
                            </ul>
                        </>
                    )}
                >
                    <LiveDemo presets={presets} lang={meta.language} source="learn_article_top" />
                </Hero>

                <div className={al.articleBody}>
            <article className={styles.guide}>
                <div className={styles.guideCols}>
                    <div className={styles.guideMain}>
                        <ArticleToc rootId="guide-body" inline extra={TOC_EXTRA} />
                        <div className={`${styles.prose} ${styles.guideBody}`} id="guide-body">
                            <Body />
                        </div>
                        <MarkRead slug={meta.slug} />

                        {quiz?.length > 0 && (
                            <section className={styles.guideSection}>
                                <p className={styles.sectionKicker}>Practice</p>
                                <h2 className={styles.sectionTitle} id="quiz">Check yourself</h2>
                                <Quiz questions={quiz} lang={meta.language} />
                            </section>
                        )}

                        {!ja && <WorkbookCard page="learn" slug={meta.slug} />}

                        {faq?.length > 0 && (
                            <section className={`${styles.guideSection} ${styles.faq}`}>
                                <p className={styles.sectionKicker}>{faq.length} answers</p>
                                <h2 className={styles.sectionTitle} id="faq">Questions learners ask</h2>
                                {faq.map(({ q, a }) => (
                                    <details key={q} className={styles.faqItem}>
                                        <summary>{q}</summary>
                                        <p>{a}</p>
                                    </details>
                                ))}
                            </section>
                        )}


                        {more.length > 0 && (
                            <section className={styles.guideSection}>
                                <p className={styles.sectionKicker}>Next in the reading order</p>
                                <h2 className={styles.sectionTitle}>Keep going</h2>
                                <ul className={`${styles.cards} ${styles.moreCards}`}>
                                    {more.map(({ meta: m }) => (
                                        <li key={m.slug}>
                                            <Link href={`/learn/${m.slug}`} className={`${styles.card} ${styles[`tone_${m.color}`] || ''}`}>
                                                {m.topic && <img src={`/images/topics/${m.topic}.webp`} alt="" width="160" height="125" loading="lazy" className={styles.moreArt} />}
                                                <span className={styles.cardTitle} lang={m.language}>{m.shortTitle}</span>
                                                <span className={styles.cardDek}>{m.description.split('. ')[0].replace(/\.$/, '')}.</span>
                                                <span className={styles.cardMeta}>{m.level} · {m.minutes} min</span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </div>

                    <aside className={styles.rail} aria-label="About this guide">
                        <ArticleToc rootId="guide-body" extra={TOC_EXTRA} />

                        {meta.grammar?.length > 0 && (
                            <div className={styles.railCard}>
                                <p className={styles.railLabel}>Grammar in this guide</p>
                                <ul className={styles.railForms}>
                                    {meta.grammar.map((g) => (
                                        <li key={g.form}>
                                            <b lang={meta.language}>{g.form}</b>
                                            <span>{g.label}</span>
                                        </li>
                                    ))}
                                </ul>
                                {quiz?.length > 0 && <a href="#quiz" className={styles.railButton}>Take the {quiz.length}-question quiz</a>}
                            </div>
                        )}

                        <div className={`${styles.railCard} ${styles.railAbout}`}>
                            <div className={styles.railAboutHead}>
                                <Mascot pose="teach" size={56} label="" />
                                <p className={styles.railLabel}>About this guide</p>
                            </div>
                            <p>
                                Written by the Hanbok team for English speakers. Every Korean example is real, everyday
                                Korean you can tap to see each word, and open in the analyzer for a full breakdown.
                            </p>
                            <p className={styles.railFine}>
                                Updated {formatDate(meta.updated || meta.published)}.{' '}
                                <Link href="/feedback">Spot a mistake? Tell us</Link> and we fix it.
                            </p>
                        </div>
                    </aside>
                </div>
            </article>
                </div>

                <Suspense fallback={null}>
                    <ProofReviews />
                </Suspense>

                <PopularWords />
                <PopularSayings />

                <FinalCta source="learn_article" title="Now try it on a real sentence">
                    <p className={al.finalSub}>Paste a line from a show, a song or a text. Hanbok explains every word in it.</p>
                    <PasteBox lang={meta.language} source="learn_article" id="learn-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
            <StickyTry source="learn_article" />
        </LearnShell>
    );
}
