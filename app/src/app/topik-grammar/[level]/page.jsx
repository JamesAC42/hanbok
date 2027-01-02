import Link from 'next/link';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import Tiger from '@/components/Tiger';
import { TOPIK_LEVELS, itemsAtLevel, topikLevelHref, getTopikLevel, hasLevelPage } from '@/content/topik';
import { STUDY_LEVELS, wordLevelHref, readingLevelHref } from '@/content/topik/levels';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

export const dynamicParams = false;

export function generateStaticParams() {
    return TOPIK_LEVELS.filter((l) => hasLevelPage(l.level)).map((l) => ({ level: `level-${l.level}` }));
}

export async function generateMetadata({ params }) {
    const { level } = await params;
    const l = getTopikLevel(level);
    if (!l || !hasLevelPage(l.level)) return {};
    const count = itemsAtLevel(l.level).length;
    const title = `TOPIK ${l.level} Grammar List: ${count} Patterns with Examples (${l.exam})`;
    const description = `The grammar for TOPIK level ${l.level} (${l.exam}): ${count} patterns, each with how to attach it, look-alikes to avoid and example sentences you can tap.`;
    const url = topikLevelHref(l.level);
    return {
        title,
        description,
        alternates: { canonical: url },
        openGraph: { url, title, description, siteName: SITE_NAME },
    };
}

export default async function TopikLevelPage({ params }) {
    const { level } = await params;
    const l = getTopikLevel(level);
    if (!l) notFound();
    const items = itemsAtLevel(l.level);
    if (!hasLevelPage(l.level)) notFound();
    const url = `${SITE_URL}${topikLevelHref(l.level)}`;
    const others = TOPIK_LEVELS.filter((o) => o.level !== l.level && hasLevelPage(o.level));
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        { '@type': 'ListItem', position: 1, name: 'TOPIK grammar', item: `${SITE_URL}/topik-grammar` },
                        { '@type': 'ListItem', position: 2, name: `TOPIK level ${l.level} grammar`, item: url },
                    ],
                },
                buildItemList({
                    name: `TOPIK level ${l.level} grammar`,
                    url,
                    items: items.map((item) => ({ name: `${item.form} (${item.meaning})`, url: `${SITE_URL}${item.href}` })),
                }),
            ].filter(Boolean)} />
            <header className={styles.hubHeader}>
                <Tiger pose="teach" size={110} motion="bob" />
                <div>
                    <p className={styles.label}><Link href="/topik-grammar" style={{ color: 'inherit' }}>TOPIK grammar</Link> › {l.exam}</p>
                    <h1 className={styles.title}>TOPIK level {l.level} grammar list</h1>
                    <p className={styles.dek}>
                        {items.length} grammar points for TOPIK level {l.level}. {l.dek} Tap any one for how to attach it,
                        the look-alikes it gets confused with and example sentences.
                    </p>
                </div>
            </header>
            <section className={own.group}>
                <ul className={own.grid}>
                    {items.map((item) => (
                        <li key={item.key}>
                            <Link href={item.href} className={own.tile}>
                                <span className={own.tileKo} lang="ko">{item.form}</span>
                                <span className={own.tileEn}>{item.meaning}</span>
                                <span className={own.tileRom}>{item.guide ? 'Guide' : `Level ${item.level}`}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
            <nav className={`${styles.chipRow} ${own.jumpNav}`} aria-label="Other TOPIK levels">
                {STUDY_LEVELS.some((s) => s.level === l.level) && (
                    <>
                        <Link href={wordLevelHref(l.level)} className={`${styles.filterChip} ${own.jump}`}>Level {l.level} words</Link>
                        <Link href={readingLevelHref(l.level)} className={`${styles.filterChip} ${own.jump}`}>Level {l.level} reading</Link>
                    </>
                )}
                {others.map((o) => (
                    <Link key={o.level} href={topikLevelHref(o.level)} className={`${styles.filterChip} ${own.jump}`}>Level {o.level} grammar</Link>
                ))}
                <Link href="/topik-grammar" className={`${styles.filterChip} ${own.jump}`}>All levels</Link>
            </nav>
        </LearnShell>
    );
}
