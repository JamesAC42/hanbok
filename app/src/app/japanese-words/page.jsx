import Link from 'next/link';
import LearnShell from '@/components/learn/LearnShell';
import Tiger from '@/components/Tiger';
import { jaWordLists, jaWordListHref } from '@/content/japanese-words';
import { JsonLd, SITE_URL } from '@/lib/seo';
import { buildItemList } from '@/lib/structuredData';
import styles from '@/styles/pages/learn.module.scss';
import own from '@/styles/pages/phrases.module.scss';

const TITLE = 'Japanese Word Lists: Numbers, Days, Colors, Kana and Slang';
const DESCRIPTION = 'Japanese words by topic, with readings and romaji: numbers, counters, days, months, dates, time, colors, family, honorifics, slang, swear words, and hiragana and katakana charts.';

export const metadata = {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: '/japanese-words' },
    openGraph: { url: '/japanese-words', title: TITLE, description: DESCRIPTION },
};

// A tile shows the first headline word only.
const first = (text) => text.split(/[,、/…]/)[0].trim();

// Spot illustration per list (public/images/topics/*.webp); the word-list art has no script in it.
const LIST_ART = {
    numbers: 'wl-numbers', counters: 'wl-numbers', 'days-of-the-week': 'wl-days', months: 'wl-months', dates: 'wl-months',
    'telling-time': 'daily', colors: 'wl-colors', family: 'wl-family', animals: 'wl-animals', weather: 'wl-weather',
    seasons: 'celebrate', food: 'ja-food', 'body-parts': 'feelings', honorifics: 'ja-people', pronouns: 'people',
    'swear-words': 'wl-swear', 'texting-slang': 'wl-texting', 'anime-words': 'anime', hiragana: 'basics', katakana: 'vocab',
};

export default function JapaneseWordsIndex() {
    const itemList = buildItemList({
        name: 'Japanese word lists',
        url: `${SITE_URL}/japanese-words`,
        items: jaWordLists.map((list) => ({ name: list.topic, url: `${SITE_URL}${jaWordListHref(list)}` })),
    });
    return (
        <LearnShell>
            <JsonLd data={[
                {
                    '@context': 'https://schema.org',
                    '@type': 'CollectionPage',
                    name: 'Japanese word lists',
                    url: `${SITE_URL}/japanese-words`,
                    hasPart: jaWordLists.map((l) => ({ '@type': 'WebPage', name: l.topic, url: `${SITE_URL}${jaWordListHref(l)}` })),
                },
                itemList,
            ].filter(Boolean)} />
            <header className={`${styles.hubHeader} ${styles.hubJa}`}>
                <Tiger pose="wave" size={110} motion="bob" />
                <div>
                    <p className={styles.label}>Japanese word lists</p>
                    <h1 className={styles.title}>Japanese words by topic</h1>
                    <p className={styles.dek}>
                        {jaWordLists.length} lists, from numbers and the kana charts to the slang you hear in anime. Want one
                        phrase instead? Try <Link href="/japanese/how-to-say">how to say it in Japanese</Link> or{' '}
                        <Link href="/japanese/phrases">Japanese words explained</Link>.
                    </p>
                </div>
            </header>
            <section className={own.group}>
                <ul className={`${own.grid} ${own.listGrid}`}>
                    {jaWordLists.map((l) => (
                        <li key={l.slug}>
                            <Link href={jaWordListHref(l)} className={`${own.tile} ${own.listTile}`}>
                                {LIST_ART[l.slug] && <img src={`/images/topics/${LIST_ART[l.slug]}.webp`} alt="" width="160" height="125" loading="lazy" className={own.listArt} />}
                                <span className={own.tileSay}>{l.topic}</span>
                                <span className={own.tileKo} lang="ja">{first(l.answer.ja)}</span>
                                <span className={own.tileRom}>{first(l.answer.roman)}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
        </LearnShell>
    );
}
