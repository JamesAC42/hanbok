import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import GroupHead from '@/components/learn/GroupHead';
import Tiger from '@/components/Tiger';
import { jaSayings, jaSayingHref, CATEGORIES } from '@/content/japanese-how-to-say';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

const TITLE = 'How to Say It in Japanese: Everyday Phrases, Casual to Polite';
const DESCRIPTION = 'How to say hello, thank you, I love you, I miss you, good night and more in Japanese. The casual, polite and formal versions, when to use each, and examples with furigana you can tap.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/japanese/how-to-say' },
    openGraph: { url: '/japanese/how-to-say', title: TITLE, description: DESCRIPTION },
};

export default function JapaneseHowToSayIndex() {
    const groups = CATEGORIES.map((c) => ({ ...c, items: jaSayings.filter((s) => s.category === c.key) })).filter((g) => g.items.length);
    const rendered = groups.flatMap((group) => group.items);
    const itemList = buildItemList({
        name: 'How to say it in Japanese',
        url: `${SITE_URL}/japanese/how-to-say`,
        items: rendered.map((saying) => ({
            name: `How to say "${saying.english}" in Japanese`,
            url: `${SITE_URL}${jaSayingHref(saying)}`,
        })),
    });
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'CollectionPage',
                    name: 'How to say it in Japanese',
                    url: `${SITE_URL}/japanese/how-to-say`,
                    hasPart: jaSayings.map((s) => ({ '@type': 'WebPage', name: `How to say "${s.english}" in Japanese`, url: `${SITE_URL}${jaSayingHref(s)}` })),
                },
                itemList,
            ].filter(Boolean)} />
            <header className={`${styles.hubHeader} ${styles.hubJa}`}>
                <Tiger pose="wave" size={110} motion="bob" />
                <div>
                    <p className={styles.label}>How to say it in Japanese</p>
                    <h1 className={styles.title}>How do you say that in Japanese?</h1>
                    <p className={styles.dek}>
                        {jaSayings.length} everyday things to say, each with the casual, polite and formal version and
                        examples with furigana you can tap. Wondering what a word you heard means instead? Try{' '}
                        <Link href="/japanese/phrases">Japanese words</Link>. Need a whole set of words, like numbers or the kana charts? See{' '}
                        <Link href="/japanese-words">Japanese word lists</Link>. For grammar, see the{' '}
                        <Link href="/japanese/grammar">Japanese grammar list</Link>. Learning Chinese too? See{' '}
                        <Link href="/chinese/how-to-say">how to say it in Chinese</Link>.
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
                                <Link href={jaSayingHref(s)} className={own.tile}>
                                    <span className={own.tileSay}>{s.english}</span>
                                    <span className={own.tileKo} lang="ja">{s.answer.ja}</span>
                                    <span className={own.tileRom}>{s.answer.roman}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </LearnShell>
    );
}
