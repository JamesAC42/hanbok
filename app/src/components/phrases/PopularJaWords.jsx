import Link from 'next/link';
import { getJaPhrase, jaPhraseHref } from '@/content/japanese-phrases';
import styles from '@/styles/pages/adlanding.module.scss';

// The Japanese word pages Google shows most (Search Console impressions,
// Dec 2026), linked from every Japanese content page so they rank higher.
export const POPULAR_JA = [
    'kimochi', 'onegaishimasu', 'dame', 'imouto', 'ohayou', 'konbanwa', 'arigatou-gozaimasu', 'yamete', 'chotto-matte', 'arigatou',
    'hai', 'ore', 'okaasan', 'yabai', 'chan', 'anata', 'yatta', 'suki', 'ara-ara', 'mata-ne',
];

export default function PopularJaWords({ exclude, title = 'Most looked-up Japanese words' }) {
    const words = POPULAR_JA.filter((s) => s !== exclude).map(getJaPhrase).filter(Boolean);
    if (!words.length) return null;
    return (
        <nav className={styles.popularWords} aria-label={title}>
            <h2 className={styles.popularTitle}>{title}</h2>
            <ul>
                {words.map((p) => (
                    <li key={p.slug}>
                        <Link href={jaPhraseHref(p)}>
                            <b lang="ja">{p.ja}</b> <span>{p.roman} meaning</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
