import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import GroupHead from '@/components/learn/GroupHead';
import Tiger from '@/components/Tiger';
import { jaPatterns, jaPatternHref, CATEGORIES, LEVELS } from '@/content/japanese-grammar';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import { Faq } from '@/components/adlanding/LandingParts';
import { StartHere, HowItWorks, GRAMMAR_FAQ } from '@/components/japanese/GrammarBasics';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

// "japanese grammar" is the hub's main query (position ~6, Dec 2026), so the
// title leads with it.
const TITLE = `Japanese Grammar: ${jaPatterns.length} Points from N5 to N3, Explained`;
const DESCRIPTION = `How Japanese grammar works in six rules, the 17 points to learn first, and all ${jaPatterns.length} grammar points from JLPT N5 to N3 with examples and furigana.`;

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/japanese/grammar' },
    openGraph: { url: '/japanese/grammar', title: TITLE, description: DESCRIPTION },
};

export default function JapaneseGrammarIndex() {
    const groups = CATEGORIES.map((c) => ({
        ...c,
        items: jaPatterns
            .filter((p) => p.category === c.key)
            .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level)),
    })).filter((g) => g.items.length);
    const rendered = groups.flatMap((group) => group.items);
    const itemList = buildItemList({
        name: 'Japanese grammar list',
        url: `${SITE_URL}/japanese/grammar`,
        items: rendered.map((pattern) => ({
            name: `${pattern.form} (${pattern.meaning})`,
            url: `${SITE_URL}${jaPatternHref(pattern)}`,
        })),
    });
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'CollectionPage',
                    name: 'Japanese grammar list',
                    url: `${SITE_URL}/japanese/grammar`,
                    hasPart: jaPatterns.map((p) => ({ '@type': 'WebPage', name: `${p.form} (${p.meaning})`, url: `${SITE_URL}${jaPatternHref(p)}` })),
                },
                itemList,
                {
                    '@context': 'https://schema.org',
                    '@type': 'FAQPage',
                    mainEntity: GRAMMAR_FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
                },
            ].filter(Boolean)} />
            <header className={`${styles.hubHeader} ${styles.hubJa}`}>
                <Tiger pose="think" size={110} motion="bob" />
                <div>
                    <p className={styles.label}>Japanese grammar</p>
                    <h1 className={styles.title}>Japanese grammar</h1>
                    <p className={styles.dek}>
                        The full list: {jaPatterns.length} particles, verb forms and patterns from JLPT N5 to N3, each with how to form it,
                        when to use it and example sentences with furigana you can tap. Stuck on a real sentence? Paste it into
                        the <Link href="/japanese-sentence-analyzer">Japanese sentence analyzer</Link>. Heard a word in an
                        anime? See <Link href="/japanese/phrases">Japanese words explained</Link>.
                    </p>
                </div>
            </header>
            <StartHere />
            <h2 className={own.basicsH2Center}>All {jaPatterns.length} Japanese grammar points</h2>
            <nav className={`${styles.chipRow} ${own.jumpNav}`} aria-label="Jump to a topic">
                {groups.map((g) => (
                    <a key={g.key} href={`#${g.key}`} className={`${styles.filterChip} ${own.jump}`}>{g.title} ({g.items.length})</a>
                ))}
            </nav>
            {groups.map((g) => (
                <section key={g.key} id={g.key} className={own.group}>
                    <GroupHead hub="jaGrammar" group={g} />
                    <ul className={own.grid}>
                        {g.items.map((p) => (
                            <li key={p.slug}>
                                <Link href={jaPatternHref(p)} className={own.tile}>
                                    <span className={own.tileKo} lang="ja">{p.form}</span>
                                    <span className={own.tileEn}>{p.meaning}</span>
                                    <span className={own.tileRom}>{p.roman} · {p.level}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
            <HowItWorks />
            <div className={own.group}>
                <Faq items={GRAMMAR_FAQ} title="Japanese grammar questions" inColumn />
            </div>
        </LearnShell>
    );
}
