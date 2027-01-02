import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Tiger from '@/components/Tiger';
import { wordLists, wordListHref } from '@/content/korean-words';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

const TITLE = 'Korean Word Lists: Numbers, Days, Colors, Family and Slang';
const DESCRIPTION = 'Korean words by topic, with romanization: numbers, days of the week, months, colors, family, animals, weather, texting slang and swear words. Each list has notes and examples you can tap.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/korean-words' },
};

// A tile shows the first headline word only ("월요일", not the whole list).
const first = (text) => text.split(/[,/…]/)[0].trim();

// Spot illustration per list (public/images/topics/wl-*.webp).
const LIST_ART = {
    numbers: 'wl-numbers', 'days-of-the-week': 'wl-days', months: 'wl-months', colors: 'wl-colors',
    family: 'wl-family', animals: 'wl-animals', weather: 'wl-weather', 'texting-slang': 'wl-texting',
    'swear-words': 'wl-swear',
};

export default function KoreanWordsIndex() {
    const itemList = buildItemList({
        name: 'Korean word lists',
        url: `${SITE_URL}/korean-words`,
        items: wordLists.map((list) => ({
            name: list.topic,
            url: `${SITE_URL}${wordListHref(list)}`,
        })),
    });
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'CollectionPage',
                    name: 'Korean word lists',
                    url: `${SITE_URL}/korean-words`,
                    hasPart: wordLists.map((l) => ({ '@type': 'WebPage', name: l.topic, url: `${SITE_URL}${wordListHref(l)}` })),
                },
                itemList,
            ].filter(Boolean)} />
            <header className={styles.hubHeader}>
                <Tiger pose="teach" size={110} motion="bob" />
                <div>
                    <p className={styles.label}>Korean word lists</p>
                    <h1 className={styles.title}>Korean words by topic</h1>
                    <p className={styles.dek}>
                        {wordLists.length} lists, from numbers and colors to the swear words you hear in dramas. Want one
                        phrase instead? Try <Link href="/how-to-say">how to say it in Korean</Link> or{' '}
                        <Link href="/phrases">Korean phrases</Link>. Studying for the
                        test? See the <Link href="/topik-words">TOPIK vocabulary lists</Link>.
                    </p>
                </div>
            </header>
            <section className={own.group}>
                <ul className={`${own.grid} ${own.listGrid}`}>
                    {wordLists.map((l) => (
                        <li key={l.slug}>
                            <Link href={wordListHref(l)} className={`${own.tile} ${own.listTile}`}>
                                {LIST_ART[l.slug] && <img src={`/images/topics/${LIST_ART[l.slug]}.webp`} alt="" width="160" height="125" loading="lazy" className={own.listArt} />}
                                <span className={own.tileSay}>{l.topic}</span>
                                <span className={own.tileKo} lang="ko">{first(l.answer.ko)}</span>
                                <span className={own.tileRom}>{first(l.answer.roman)}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
        </LearnShell>
    );
}
