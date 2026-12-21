import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import GroupHead from '@/components/learn/GroupHead';
import Tiger from '@/components/Tiger';
import { zhPhrases, zhPhraseHref, CATEGORIES } from '@/content/chinese-phrases';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

const TITLE = 'Chinese Words from C-Dramas, Slang and Everyday Life, Explained';
const DESCRIPTION = 'What do jiayou, gege, shizun and yyds mean? Plain-English meanings of the Chinese words you hear in C-dramas, songs and real life, with examples in pinyin you can tap.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/chinese/phrases' },
    openGraph: { url: '/chinese/phrases', title: TITLE, description: DESCRIPTION },
};

export default function ChinesePhrasesIndex() {
    const groups = CATEGORIES.map((c) => ({ ...c, items: zhPhrases.filter((p) => p.category === c.key) })).filter((g) => g.items.length);
    const rendered = groups.flatMap((group) => group.items);
    const itemList = buildItemList({
        name: 'Hanbok Chinese words',
        url: `${SITE_URL}/chinese/phrases`,
        items: rendered.map((phrase) => ({
            name: phrase.zh,
            url: `${SITE_URL}${zhPhraseHref(phrase)}`,
        })),
    });
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'DefinedTermSet',
                    name: 'Hanbok Chinese words',
                    url: `${SITE_URL}/chinese/phrases`,
                    hasDefinedTerm: zhPhrases.map((p) => ({ '@type': 'DefinedTerm', name: p.zh, alternateName: [p.pinyin, p.roman], description: p.meaning, url: `${SITE_URL}${zhPhraseHref(p)}` })),
                },
                itemList,
            ].filter(Boolean)} />
            <header className={`${styles.hubHeader} ${styles.hubZh}`}>
                <Tiger pose="wave" size={110} motion="bob" />
                <div>
                    <p className={styles.label}>Chinese words</p>
                    <h1 className={styles.title}>What does that Chinese word mean?</h1>
                    <p className={styles.dek}>
                        The {zhPhrases.length} words you keep hearing in C-dramas, danmei novels, songs and everyday Mandarin, explained
                        in plain English with examples in pinyin. Want to say something instead? See{' '}
                        <Link href="/chinese/how-to-say">how to say it in Chinese</Link>. Learning Japanese or Korean too? See{' '}
                        <Link href="/japanese/phrases">Japanese words</Link> and <Link href="/phrases">Korean words</Link>.
                    </p>
                </div>
            </header>
            <nav className={`${styles.chipRow} ${own.jumpNav}`} aria-label="Jump to a topic">
                {groups.map((g) => (
                    <a key={g.key} href={`#${g.key}`} className={`${styles.filterChip} ${own.jump}`}>{g.title} ({g.items.length})</a>
                ))}
            </nav>
            {groups.map((g) => (
                <section key={g.key} id={g.key} className={own.group}>
                    <GroupHead hub="zhPhrases" group={g} />
                    <ul className={own.grid}>
                        {g.items.map((p) => (
                            <li key={p.slug}>
                                <Link href={zhPhraseHref(p)} className={own.tile}>
                                    <span className={own.tileKo} lang="zh">{p.zh}</span>
                                    <span className={own.tileRom}>{p.pinyin}</span>
                                    <span className={own.tileEn}>{p.meaning}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </LearnShell>
    );
}
