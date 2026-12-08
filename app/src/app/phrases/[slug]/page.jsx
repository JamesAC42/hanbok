import Link from 'next/link';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import Example from '@/components/learn/Example';
import Mascot from '@/components/Mascot';
import TryCard from '@/components/phrases/TryCard';
import SayIt from '@/components/phrases/SayIt';
import PasteBox from '@/components/adlanding/PasteBox';
import SaveWord from '@/components/adlanding/SaveWord';
import StickyTry from '@/components/adlanding/StickyTry';
import HeroArtPreload from '@/components/adlanding/HeroArtPreload';
import { AfterBreakdown, Reviews, Faq, FinalCta } from '@/components/adlanding/LandingParts';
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

// The page's own example lines become the demo at the top, one tab each.
const sentenceOf = (words) => words.map((w) => w.parts.map((part) => part.t).join('')).join(' ');
const tabLabel = (en) => {
    const clean = en.replace(/[.!?]+$/, '');
    if (clean.length <= 26) return clean;
    const space = clean.lastIndexOf(' ', 24);
    return `${clean.slice(0, space > 10 ? space : 24)}…`;
};
const demoPresets = (p) => p.examples.map((ex, i) => ({
    key: `ex${i + 1}`,
    label: tabLabel(ex.en),
    sentence: sentenceOf(ex.words),
    en: ex.en,
    context: ex.context,
    words: ex.words,
}));
// Open on the richest example: the one with the most words to tap through.
const richest = (presets) => presets.reduce((best, pr, i) => (pr.words.length > presets[best].words.length ? i : best), 0);

const WHY = {
    casual: (ko) => `${ko} is casual. Use it with close friends and people younger than you.`,
    polite: (ko) => `${ko} is polite, so it is safe with most people.`,
    formal: (ko) => `${ko} is formal. It fits strangers, work and customers, and it is never rude.`,
    any: (ko) => `${ko} works in most situations.`,
};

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
    const [songs, { stats }] = await Promise.all([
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
    const start = richest(presets);
    const why = (WHY[p.register] || WHY.any)(p.ko);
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
                                <SayIt text={p.ko} />
                                <SaveWord ko={p.ko} en={p.meaning} />
                                <span className={styles.register}>{REGISTER[p.register]}</span>
                            </div>
                        </div>
                        {presets.length > 0 && (
                            <div className={styles.phraseCard}>
                                <Mascot pose="teach" size={86} label="" className={styles.heroMascot} />
                                <p className={styles.phraseCardLabel}>See it in a real sentence</p>
                                <TryCard word={p.ko} register={p.register} why={why} presets={presets} start={start} lines={lines} />
                            </div>
                        )}
                    </div>
                </section>

                <div className={styles.phraseBody}>
                    <div className={styles.phraseMain}>
                        <div className={styles.answer}><p>{p.intro}</p></div>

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

                        <div className={styles.railInline}>{tryOwn('phrase-try-mid')}</div>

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

                        {lines.length > 0 && (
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
                        )}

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
                            <dl className={styles.facts}>
                                <div><dt>Korean</dt><dd lang="ko">{p.ko}</dd></div>
                                <div><dt>Say it</dt><dd>{p.roman}</dd></div>
                                {p.aka?.length > 0 && <div><dt>Also spelled</dt><dd>{p.aka.slice(0, 4).join(', ')}</dd></div>}
                                <div><dt>Who to</dt><dd>{REGISTER[p.register]}</dd></div>
                            </dl>
                        </div>
                    </aside>
                </div>

                <AfterBreakdown
                    word={p.ko}
                    wordEn={p.meaning}
                    sentence={presets[start]?.sentence || p.ko}
                />

                <Reviews stats={stats} />

                <FinalCta source="phrase_page" title={`Heard ${p.ko} in a drama or a song?`}>
                    <p className={styles.finalSub}>Paste the whole line. Hanbok explains every word in it.</p>
                    <PasteBox lang="ko" source="phrase_page" id="phrase-try-bottom" tone="dark" placeholder="Paste the line here" />
                </FinalCta>
            </div>
            <StickyTry source="phrase_page" title={`See ${p.ko} in your own line`} />
        </LearnShell>
    );
}
