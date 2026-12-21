import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import GroupHead from '@/components/learn/GroupHead';
import Tiger from '@/components/Tiger';
import { zhSayings, zhSayingHref, CATEGORIES } from '@/content/chinese-how-to-say';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

const TITLE = 'How to Say It in Chinese: Everyday Mandarin Phrases';
const DESCRIPTION = 'How to say hello, thank you, I love you, I miss you, happy new year and more in Chinese. The casual and polite versions in Mandarin, when to use each, and examples with pinyin you can tap.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/chinese/how-to-say' },
    openGraph: { url: '/chinese/how-to-say', title: TITLE, description: DESCRIPTION },
};

export default function ChineseHowToSayIndex() {
    const groups = CATEGORIES.map((c) => ({ ...c, items: zhSayings.filter((s) => s.category === c.key) })).filter((g) => g.items.length);
    const rendered = groups.flatMap((group) => group.items);
    const itemList = buildItemList({
        name: 'How to say it in Chinese',
        url: `${SITE_URL}/chinese/how-to-say`,
        items: rendered.map((saying) => ({
            name: `How to say "${saying.english}" in Chinese`,
            url: `${SITE_URL}${zhSayingHref(saying)}`,
        })),
    });
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'CollectionPage',
                    name: 'How to say it in Chinese',
                    url: `${SITE_URL}/chinese/how-to-say`,
                    hasPart: zhSayings.map((s) => ({ '@type': 'WebPage', name: `How to say "${s.english}" in Chinese`, url: `${SITE_URL}${zhSayingHref(s)}` })),
                },
                itemList,
            ].filter(Boolean)} />
            <header className={`${styles.hubHeader} ${styles.hubZh}`}>
                <Tiger pose="wave" size={110} motion="bob" />
                <div>
                    <p className={styles.label}>How to say it in Chinese</p>
                    <h1 className={styles.title}>How do you say that in Chinese?</h1>
                    <p className={styles.dek}>
                        {zhSayings.length} everyday things to say in Mandarin Chinese, each with the casual and polite version and
                        examples with pinyin you can tap. Learning Korean or Japanese too? See{' '}
                        <Link href="/how-to-say">how to say it in Korean</Link> and{' '}
                        <Link href="/japanese/how-to-say">how to say it in Japanese</Link>. Heard a Chinese word and want
                        to know what it means? See <Link href="/chinese/phrases">Chinese words explained</Link>.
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
                    <GroupHead hub="howToSay" group={g} />
                    <ul className={own.grid}>
                        {g.items.map((s) => (
                            <li key={s.slug}>
                                <Link href={zhSayingHref(s)} className={own.tile}>
                                    <span className={own.tileSay}>{s.english}</span>
                                    <span className={own.tileKo} lang="zh">{s.answer.zh}</span>
                                    <span className={own.tileRom}>{s.answer.pinyin}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </LearnShell>
    );
}
