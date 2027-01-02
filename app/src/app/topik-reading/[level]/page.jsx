import Link from 'next/link';
import { notFound } from 'next/navigation';
import LearnShell from '@/components/learn/LearnShell';
import Tiger from '@/components/Tiger';
import PasteBox from '@/components/adlanding/PasteBox';
import Passage from '@/components/topik/Passage';
import { STUDY_LEVELS, getStudyLevel, wordLevelHref, readingLevelHref } from '@/content/topik/levels';
import { topikLevelHref } from '@/content/topik';
import { passagesAtLevel } from '@/content/topik/reading';
import { JsonLd, SITE_URL, SITE_NAME } from '@/lib/seo';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';
import tp from '@/styles/pages/topik.module.scss';

export const dynamicParams = false;

export function generateStaticParams() {
    return STUDY_LEVELS.map((l) => ({ level: `level-${l.level}` }));
}

export async function generateMetadata({ params }) {
    const l = getStudyLevel((await params).level);
    if (!l) return {};
    const count = passagesAtLevel(l.level).length;
    const title = `TOPIK Level ${l.level} Reading Practice: ${count} Short Texts`;
    const description = `${count} original ${l.exam} style reading texts for level ${l.level}, each with a question and the reason for the answer. Tap any Korean word to see what it means.`;
    const url = readingLevelHref(l.level);
    return { title, description, alternates: { canonical: url }, openGraph: { url, title, description, siteName: SITE_NAME } };
}

export default async function TopikReadingPage({ params }) {
    const l = getStudyLevel((await params).level);
    if (!l) notFound();
    const passages = passagesAtLevel(l.level);
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        { '@type': 'ListItem', position: 1, name: 'TOPIK', item: `${SITE_URL}/topik` },
                        { '@type': 'ListItem', position: 2, name: 'TOPIK reading practice', item: `${SITE_URL}/topik-reading` },
                        { '@type': 'ListItem', position: 3, name: `Level ${l.level}`, item: `${SITE_URL}${readingLevelHref(l.level)}` },
                    ],
                },
            ]} />
            <header className={styles.hubHeader}>
                <Tiger pose="teach" size={110} motion="bob" />
                <div>
                    <p className={styles.label}><Link href="/topik" style={{ color: 'inherit' }}>TOPIK</Link> › <Link href="/topik-reading" style={{ color: 'inherit' }}>Reading</Link></p>
                    <h1 className={styles.title}>TOPIK level {l.level} reading practice</h1>
                    <p className={styles.dek}>
                        {l.reading} Read each text, answer the question, then check why. Stuck on a word? Tap it.
                    </p>
                </div>
            </header>
            {passages.map((p, i) => <Passage key={p.slug} passage={p} level={l.level} number={i + 1} />)}
            <section className={tp.column}>
                <h2 className={styles.sectionTitle}>Stuck on your own practice test?</h2>
                <p className={own.groupDek}>Paste the sentence. Hanbok explains every word and the grammar holding it together.</p>
                <div className={tp.paste}><PasteBox source="topik_reading" id="topik-reading-paste" /></div>
            </section>
            <nav className={`${styles.chipRow} ${own.jumpNav}`} aria-label="More TOPIK practice">
                <Link href={wordLevelHref(l.level)} className={`${styles.filterChip} ${own.jump}`}>Level {l.level} words</Link>
                <Link href={topikLevelHref(l.level)} className={`${styles.filterChip} ${own.jump}`}>Level {l.level} grammar</Link>
                {STUDY_LEVELS.filter((o) => o.level !== l.level).map((o) => (
                    <Link key={o.level} href={readingLevelHref(o.level)} className={`${styles.filterChip} ${own.jump}`}>Level {o.level} reading</Link>
                ))}
            </nav>
        </LearnShell>
    );
}
