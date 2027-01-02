import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Tiger from '@/components/Tiger';
import { STUDY_LEVELS, readingLevelHref } from '@/content/topik/levels';
import { passagesAtLevel, passageTotal } from '@/content/topik/reading';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

const TITLE = 'TOPIK Reading Practice: Short Korean Texts by Level';
const DESCRIPTION = `${passageTotal} original TOPIK-style reading texts for levels 1 to 4. Each has a question, the reason for the answer and words you can tap for their meaning.`;

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/topik-reading' },
    openGraph: { url: '/topik-reading', title: TITLE, description: DESCRIPTION },
};

export default function TopikReadingIndex() {
    return (
        <LearnShell>
            <JsonLd data={[buildItemList({
                name: 'TOPIK reading practice',
                url: `${SITE_URL}/topik-reading`,
                items: STUDY_LEVELS.map((l) => ({ name: `TOPIK level ${l.level} reading practice`, url: `${SITE_URL}${readingLevelHref(l.level)}` })),
            })].filter(Boolean)} />
            <header className={styles.hubHeader}>
                <Tiger pose="teach" size={110} motion="bob" />
                <div>
                    <p className={styles.label}><Link href="/topik" style={{ color: 'inherit' }}>TOPIK</Link> › Reading</p>
                    <h1 className={styles.title}>TOPIK reading practice</h1>
                    <p className={styles.dek}>
                        {passageTotal} short texts written for this page, with the kinds of questions the test asks. Tap any
                        word you don&apos;t know, and see why an answer is right.
                    </p>
                </div>
            </header>
            {STUDY_LEVELS.map((l) => (
                <section key={l.level} className={own.group}>
                    <h2 className={styles.sectionTitle}><Link href={readingLevelHref(l.level)} style={{ color: 'inherit' }}>Level {l.level} reading</Link> <small>({l.exam})</small></h2>
                    <p className={own.groupDek}>{l.reading}</p>
                    <ul className={own.grid}>
                        {passagesAtLevel(l.level).map((p) => (
                            <li key={p.slug}>
                                <Link href={`${readingLevelHref(l.level)}#${p.slug}`} className={own.tile}>
                                    <span className={own.tileSay}>{p.title}</span>
                                    <span className={own.tileRom}>{p.kind}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </LearnShell>
    );
}
