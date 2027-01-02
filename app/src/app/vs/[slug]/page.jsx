import Link from 'next/link';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import LiveDemo from '@/components/adlanding/LiveDemo';
import PasteBox from '@/components/adlanding/PasteBox';
import StickyTry from '@/components/adlanding/StickyTry';
import { Hero, Faq, FinalCta } from '@/components/adlanding/LandingParts';
import { KO_PRESETS, JA_PRESETS } from '@/content/adlanding/presets';
import { competitors, getCompetitor, compareHref, tableRows, CHECKED_LABEL, ONE_LINER } from '@/content/compare';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import al from '@/styles/pages/adlanding.module.scss';
import s from '@/styles/pages/compare.module.scss';
import { getSaleOffer } from '@/lib/saleOffer';

// "Hanbok vs X" pages. The answer comes first (who should pick which), then the
// side-by-side table, where each one is better, a live demo, questions and the
// sources the facts came from. Content: content/compare.

export const dynamicParams = false;

export function generateStaticParams() {
    return competitors.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const c = getCompetitor(slug);
    if (!c) return {};
    const { title, description } = c.seo;
    const url = compareHref(c);
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { type: 'article', url, title, description, siteName: SITE_NAME },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export default async function ComparePage({ params }) {
    const { slug } = await params;
    const c = getCompetitor(slug);
    if (!c) notFound();
    const url = `${SITE_URL}${compareHref(c)}`;
    const rows = tableRows(c);
    const ja = c.lang === 'ja';
    const sale = await getSaleOffer();
    const lang = ja ? 'ja' : 'ko';
    const source = `vs_${c.slug.replace(/-/g, '_')}`;
    // Same language first, then the rest.
    const others = [
        ...competitors.filter((o) => o.slug !== c.slug && (o.lang === c.lang || o.lang === 'both' || c.lang === 'both')),
        ...competitors.filter((o) => o.slug !== c.slug && !(o.lang === c.lang || o.lang === 'both' || c.lang === 'both')),
    ];

    const structuredData = [
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Hanbok and the alternatives', item: `${SITE_URL}/alternatives` },
                { '@type': 'ListItem', position: 2, name: `Hanbok vs ${c.name}`, item: url },
            ],
        },
        {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: c.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        },
    ];

    return (
        <LearnShell bleed sale={sale}>
            <JsonLd data={structuredData} />
            <div className={al.page}>
                <Hero
                    scene={ja ? 'ja' : 'ko'}
                    mascot={ja ? 'wave' : 'teach'}
                    title={(
                        <>
                            <nav className={al.crumbs} aria-label="Breadcrumb">
                                <Link href="/alternatives">Compare</Link> <span aria-hidden="true">›</span> Hanbok vs {c.name}
                            </nav>
                            <h1 className={`${al.heroTitle} ${al.heroTitleSm}`}>{c.h1}</h1>
                        </>
                    )}
                    sub={c.lead}
                >
                    <div className={s.verdict}>
                        <div className={`${s.pick} ${s.pickThem}`}>
                            <h2>Pick {c.name} if</h2>
                            <ul>{c.pickThem.map((t) => <li key={t}>{t}</li>)}</ul>
                        </div>
                        <div className={`${s.pick} ${s.pickUs}`}>
                            <h2>Pick Hanbok if</h2>
                            <ul>{c.pickUs.map((t) => <li key={t}>{t}</li>)}</ul>
                        </div>
                        <p className={s.checked}>
                            Checked against {c.name}&apos;s own site in {c.checked || CHECKED_LABEL}. <a href="#sources">Sources</a>
                        </p>
                    </div>
                </Hero>

                <section className={al.section} aria-labelledby="side-by-side">
                    <h2 className={al.sectionTitle} id="side-by-side">{c.name} and Hanbok side by side</h2>
                    <p className={al.sectionDek}>{ONE_LINER}</p>
                    <div className={s.tableWrap}>
                        <table className={s.table}>
                            <thead>
                                <tr>
                                    <th scope="col"><span className={al.srOnly}>Feature</span></th>
                                    <th scope="col">{c.name}</th>
                                    <th scope="col">Hanbok</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((r) => (
                                    <tr key={r.key}>
                                        <th scope="row">{r.label}</th>
                                        <td data-label={c.name}>{r.them}</td>
                                        <td data-label="Hanbok">{r.us}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className={al.section} aria-labelledby="better">
                    <h2 className={al.sectionTitle} id="better">Where each one is better</h2>
                    <div className={s.wins}>
                        <article className={`${s.win} ${s.winThem}`}>
                            <h3>Where {c.name} is better</h3>
                            <ul>{c.theyWin.map((t) => <li key={t}>{t}</li>)}</ul>
                        </article>
                        <article className={`${s.win} ${s.winUs}`}>
                            <h3>Where Hanbok is better</h3>
                            <ul>{c.weWin.map((t) => <li key={t}>{t}</li>)}</ul>
                        </article>
                    </div>
                    {c.together && <p className={s.together}>{c.together}</p>}
                </section>

                <section className={`${al.section} ${al.sectionSoft}`} aria-labelledby="try">
                    <h2 className={al.sectionTitle} id="try">Try Hanbok on a real sentence</h2>
                    <p className={al.sectionDek}>Tap through the words, or paste your own line. No account needed.</p>
                    <LiveDemo presets={ja ? JA_PRESETS : KO_PRESETS} lang={lang} source={source} />
                </section>

                <Faq items={c.faq} title="Questions" />

                <section className={al.section} aria-labelledby="more">
                    <h2 className={al.sectionTitle} id="more">More comparisons</h2>
                    <ul className={s.others}>
                        <li>
                            <Link href="/alternatives" className={`${s.other} ${s.otherHub}`}>
                                <b>All the alternatives</b>
                                <span>Every tool in one table, grouped by what it is for</span>
                            </Link>
                        </li>
                        {others.map((o) => (
                            <li key={o.slug}>
                                <Link href={compareHref(o)} className={s.other}>
                                    <b>Hanbok vs {o.name}</b>
                                    <span>{o.bestFor}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className={al.section} id="sources" aria-label="Sources">
                    <div className={s.sources}>
                        Facts about {c.name} were checked in {c.checked || CHECKED_LABEL} on these pages. Prices and features change, so check
                        {' '}{c.name}&apos;s site before you buy. If something here is out of date, tell us on the{' '}
                        <Link href="/feedback">feedback page</Link>.
                        <ul>
                            {c.sources.map((src) => (
                                <li key={src.url}><a href={src.url} target="_blank" rel="noopener noreferrer nofollow">{src.label}</a></li>
                            ))}
                        </ul>
                    </div>
                </section>

                <FinalCta source={source} title={ja ? 'Got a Japanese line you can\'t read?' : 'Got a line you can\'t read?'}>
                    <PasteBox lang={lang} source={`${source}_bottom`} id="compare-try-bottom" tone="dark"
                        placeholder={ja ? 'Paste a Japanese sentence' : 'Paste a Korean sentence'} />
                </FinalCta>
            </div>
            <StickyTry source={source} />
        </LearnShell>
    );
}
