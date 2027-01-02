import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Tiger from '@/components/Tiger';
import { Faq } from '@/components/adlanding/LandingParts';
import { TOPIK_LEVELS, topikItems, itemsAtLevel, topikLevelHref, hasLevelPage } from '@/content/topik';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

const TITLE = 'TOPIK Grammar List by Level (1 to 6), with Examples';
const DESCRIPTION = 'Every TOPIK I and TOPIK II grammar pattern, sorted by level from 1 to 6. Each one has how to attach it, how it differs from look-alikes and example sentences.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/topik-grammar' },
    openGraph: { url: '/topik-grammar', title: TITLE, description: DESCRIPTION },
};

const FAQ = [
    { q: 'What is the difference between TOPIK I and TOPIK II?', a: 'TOPIK I is the beginner test and gives level 1 or 2. TOPIK II is one test for intermediate and advanced learners and gives level 3, 4, 5 or 6 depending on your score. TOPIK II adds a writing section, and its reading passages lean on the formal and written grammar on levels 4 to 6.' },
    { q: 'Which grammar do I need for TOPIK I?', a: 'The level 1 and 2 lists: present, past and future endings, the core particles, -고, -지만, -아/어서, -(으)니까, -(으)면, wanting, being able to, noun modifiers and the polite -(으)시-. Know how each one attaches to vowel and consonant stems.' },
    { q: 'Which grammar shows up most on TOPIK II?', a: 'TOPIK II reading has questions that ask you to fill a blank with the right pattern or pick the expression closest in meaning. Look-alike pairs are the usual traps, such as -더라도 and -아/어도, -는 바람에 and -기 때문에, or -(으)ㄴ 채로 and -아/어 놓다. Every page here compares a pattern with the forms it gets confused with.' },
    { q: 'How should I study grammar for the TOPIK?', a: 'Go level by level, and for each pattern learn the meaning, how it attaches, and one sentence you could say yourself. Then read real Korean: paste a sentence from a past paper, a drama or a song into Hanbok and it shows which grammar each part uses.' },
];

export default function TopikGrammarIndex() {
    const groups = TOPIK_LEVELS.map((l) => ({ ...l, items: itemsAtLevel(l.level) })).filter((g) => g.items.length);
    const itemList = buildItemList({
        name: 'TOPIK grammar list',
        url: `${SITE_URL}/topik-grammar`,
        items: groups.filter((g) => hasLevelPage(g.level)).map((g) => ({ name: `TOPIK level ${g.level} grammar`, url: `${SITE_URL}${topikLevelHref(g.level)}` })),
    });
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'CollectionPage',
                    name: 'TOPIK grammar list',
                    url: `${SITE_URL}/topik-grammar`,
                    hasPart: topikItems.map((item) => ({ '@type': 'WebPage', name: `${item.form} (${item.meaning})`, url: `${SITE_URL}${item.href}` })),
                },
                itemList,
                {
                    '@context': 'https://schema.org',
                    '@type': 'FAQPage',
                    mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
                },
            ]} />
            <header className={styles.hubHeader}>
                <Tiger pose="teach" size={110} motion="bob" />
                <div>
                    <p className={styles.label}>TOPIK grammar</p>
                    <h1 className={styles.title}>TOPIK grammar list, level by level</h1>
                    <p className={styles.dek}>
                        {topikItems.length} grammar points for TOPIK I (levels 1 and 2) and TOPIK II (levels 3 to 6). Each one
                        explains how to attach it, when to use it, which look-alike it gets confused with, and gives example
                        sentences you can tap. Want every pattern by topic instead? See the <Link href="/grammar">Korean grammar list</Link>.
                        Studying for the test? There are <Link href="/topik-words">word lists</Link>,{' '}
                        <Link href="/topik-reading">reading texts</Link> and <Link href="/topik">test dates</Link> too.
                    </p>
                </div>
            </header>
            <nav className={`${styles.chipRow} ${own.jumpNav}`} aria-label="Jump to a level">
                {groups.map((g) => (
                    <a key={g.level} href={`#level-${g.level}`} className={`${styles.filterChip} ${own.jump}`}>Level {g.level} ({g.items.length})</a>
                ))}
            </nav>
            {groups.map((g) => (
                <section key={g.level} id={`level-${g.level}`} className={own.group}>
                    <div className={own.groupHead}>
                        <div>
                            <h2 className={styles.sectionTitle}>TOPIK level {g.level} grammar <small>({g.exam})</small></h2>
                            <p className={own.groupDek}>{g.dek}{hasLevelPage(g.level) && <> <Link href={topikLevelHref(g.level)}>See the level {g.level} list</Link>.</>}</p>
                        </div>
                    </div>
                    <ul className={own.grid}>
                        {g.items.map((item) => (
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
            ))}
            <Faq items={FAQ} title="TOPIK grammar questions" />
        </LearnShell>
    );
}
