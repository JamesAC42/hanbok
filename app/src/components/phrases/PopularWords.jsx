import Link from 'next/link';
import { getPhrase, phraseHref } from '@/content/phrases';
import styles from '@/styles/pages/adlanding.module.scss';

// The Korean words people look up most (Search Console impressions, Dec 2026),
// linked from every Korean content page so they get more internal links.
export const POPULAR = [
    'saranghae', 'kamsahamnida', 'unnie', 'jinjja', 'noona', 'yeobo', 'sunbae', 'maknae', 'oppa', 'ahjussi',
    'aegyo', 'annyeonghaseyo', 'aigoo', 'daebak', 'ajumma', 'bogo-sipeo', 'hyung', 'saranghaeyo', 'annyeong', 'appa',
];

export default function PopularWords({ exclude, title = 'Most looked-up Korean words' }) {
    const words = POPULAR.filter((s) => s !== exclude).map(getPhrase).filter(Boolean);
    if (!words.length) return null;
    return (
        <nav className={styles.popularWords} aria-label={title}>
            <h2 className={styles.popularTitle}>{title}</h2>
            <ul>
                {words.map((p) => (
                    <li key={p.slug}>
                        <Link href={phraseHref(p)}>
                            <b lang="ko">{p.ko}</b> <span>{p.roman} meaning</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
