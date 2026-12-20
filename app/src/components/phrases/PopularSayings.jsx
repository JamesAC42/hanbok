import Link from 'next/link';
import { getSaying, sayingHref } from '@/content/how-to-say';
import styles from '@/styles/pages/adlanding.module.scss';

// The how-to-say pages Google shows most (Search Console impressions, Dec 2026).
// They sit at position 6-8, where a few places up is worth many clicks, so
// Korean pages link to them the way PopularWords links the top word pages.
export const POPULAR_SAYINGS = [
    'mom', 'yes', 'teacher', 'older-sister', 'aunt', 'please', 'darling', 'beautiful', 'good', 'wait',
    'good-job', 'love', 'money', 'daughter', 'wow', 'person', 'school', 'see-you-soon', 'i-love-you-too', 'its-okay',
];

export default function PopularSayings({ exclude, title = 'Most searched: how to say it in Korean' }) {
    const items = POPULAR_SAYINGS.filter((s) => s !== exclude).map(getSaying).filter(Boolean);
    if (!items.length) return null;
    return (
        <nav className={styles.popularWords} aria-label={title}>
            <h2 className={styles.popularTitle}>{title}</h2>
            <ul>
                {items.map((s) => (
                    <li key={s.slug}>
                        <Link href={sayingHref(s)}>
                            <b>{s.english.charAt(0).toUpperCase() + s.english.slice(1)}</b> <span>in Korean: <span lang="ko">{s.answer.ko}</span></span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
